-- =============================================================================
-- SplitMate — 0001 schema
-- Money is stored as integer cents (bigint). Never store currency as float.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Helper: short human-friendly invitation code, e.g. "GETAWAY-7Q4M"
-- -----------------------------------------------------------------------------
create or replace function public.generate_invitation_code()
returns text
language plpgsql
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- no ambiguous chars
  code text;
begin
  loop
    code := '';
    for i in 1..8 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    -- Ensure uniqueness against existing events.
    exit when not exists (select 1 from public.events where invitation_code = code);
  end loop;
  return code;
end;
$$;

-- Generic updated_at maintainer.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- profiles  (one row per authenticated user; created automatically on signup)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  email        text,
  created_at   timestamptz not null default now()
);

-- Auto-create a profile whenever an auth user is created.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- events
-- -----------------------------------------------------------------------------
create table public.events (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null check (length(trim(name)) > 0),
  description          text,
  currency             text not null default 'AUD',
  start_date           date,
  end_date             date,
  owner_id             uuid not null references public.profiles (id) on delete restrict,
  invitation_code      text not null unique default public.generate_invitation_code(),
  guest_access_enabled boolean not null default true,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);

create trigger events_set_updated_at
  before update on public.events
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- participants
--   profile_id null  => an offline / guest person (name only)
--   is_active false  => deactivated (kept for history, hidden from new expenses)
-- -----------------------------------------------------------------------------
create table public.participants (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references public.events (id) on delete cascade,
  profile_id   uuid references public.profiles (id) on delete set null,
  display_name text not null check (length(trim(display_name)) > 0),
  email        text,
  access_role  text not null default 'editor' check (access_role in ('owner', 'editor', 'viewer')),
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  -- A given account can be linked to a specific event only once.
  unique (event_id, profile_id)
);

create index participants_event_idx on public.participants (event_id);
create index participants_profile_idx on public.participants (profile_id);

-- -----------------------------------------------------------------------------
-- categories (expense categories)
-- -----------------------------------------------------------------------------
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events (id) on delete cascade,
  name       text not null check (length(trim(name)) > 0),
  sort_order integer not null default 0
);

create index categories_event_idx on public.categories (event_id);

-- -----------------------------------------------------------------------------
-- expenses
--   amount_cents is always >= 0. A refund is transaction_type='refund' with a
--   positive amount; the money engine flips its sign when computing balances.
-- -----------------------------------------------------------------------------
create table public.expenses (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events (id) on delete cascade,
  category_id            uuid references public.categories (id) on delete set null,
  description            text not null check (length(trim(description)) > 0),
  amount_cents           bigint not null check (amount_cents >= 0),
  transaction_type       text not null default 'expense' check (transaction_type in ('expense', 'refund')),
  paid_by_participant_id uuid not null references public.participants (id) on delete restrict,
  split_method           text not null check (split_method in ('equal', 'weighted', 'exact', 'percentage')),
  expense_date           date,
  notes                  text,
  receipt_url            text,
  created_by             uuid references public.profiles (id) on delete set null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index expenses_event_idx on public.expenses (event_id);
create index expenses_category_idx on public.expenses (category_id);
create index expenses_payer_idx on public.expenses (paid_by_participant_id);

create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- expense_splits
--   One row per participant considered for an expense.
--   is_included=false rows are kept so toggling is cheap; allocated_cents is 0.
--   allocated_cents is the server-computed, verified share.
-- -----------------------------------------------------------------------------
create table public.expense_splits (
  id              uuid primary key default gen_random_uuid(),
  expense_id      uuid not null references public.expenses (id) on delete cascade,
  participant_id  uuid not null references public.participants (id) on delete restrict,
  is_included     boolean not null default true,
  weight          numeric(12, 4) check (weight is null or weight >= 0),
  exact_cents     bigint check (exact_cents is null or exact_cents >= 0),
  percentage      numeric(7, 4) check (percentage is null or (percentage >= 0 and percentage <= 100)),
  allocated_cents bigint not null default 0 check (allocated_cents >= 0),
  unique (expense_id, participant_id)
);

create index expense_splits_expense_idx on public.expense_splits (expense_id);
create index expense_splits_participant_idx on public.expense_splits (participant_id);

-- -----------------------------------------------------------------------------
-- settlements  (RECORDED payments only — suggestions are computed live in-app)
-- -----------------------------------------------------------------------------
create table public.settlements (
  id                   uuid primary key default gen_random_uuid(),
  event_id             uuid not null references public.events (id) on delete cascade,
  from_participant_id  uuid not null references public.participants (id) on delete restrict,
  to_participant_id    uuid not null references public.participants (id) on delete restrict,
  amount_cents         bigint not null check (amount_cents > 0),
  status               text not null default 'paid' check (status in ('pending', 'paid')),
  marked_paid_at       timestamptz,
  created_at           timestamptz not null default now(),
  check (from_participant_id <> to_participant_id)
);

create index settlements_event_idx on public.settlements (event_id);

-- -----------------------------------------------------------------------------
-- participant_groups  (saved sub-groups for the "select by group" quick-picker)
-- -----------------------------------------------------------------------------
create table public.participant_groups (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events (id) on delete cascade,
  name       text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

create table public.participant_group_members (
  group_id       uuid not null references public.participant_groups (id) on delete cascade,
  participant_id uuid not null references public.participants (id) on delete cascade,
  primary key (group_id, participant_id)
);

-- -----------------------------------------------------------------------------
-- shopping list
-- -----------------------------------------------------------------------------
create table public.shopping_categories (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events (id) on delete cascade,
  name       text not null check (length(trim(name)) > 0),
  sort_order integer not null default 0
);

create table public.shopping_items (
  id                         uuid primary key default gen_random_uuid(),
  event_id                   uuid not null references public.events (id) on delete cascade,
  shopping_category_id       uuid references public.shopping_categories (id) on delete set null,
  name                       text not null check (length(trim(name)) > 0),
  is_purchased               boolean not null default false,
  responsible_participant_id uuid references public.participants (id) on delete set null,
  estimated_cents            bigint check (estimated_cents is null or estimated_cents >= 0),
  actual_cents               bigint check (actual_cents is null or actual_cents >= 0),
  converted_expense_id       uuid references public.expenses (id) on delete set null,
  created_at                 timestamptz not null default now()
);

create index shopping_items_event_idx on public.shopping_items (event_id);

-- -----------------------------------------------------------------------------
-- Guard: never hard-delete a participant that is attached to real data.
-- The app must deactivate (is_active=false) instead. This is enforced in the DB
-- so it can't be bypassed from the client.
-- -----------------------------------------------------------------------------
create or replace function public.prevent_attached_participant_delete()
returns trigger
language plpgsql
as $$
begin
  if exists (select 1 from public.expenses e where e.paid_by_participant_id = old.id)
     or exists (select 1 from public.expense_splits s where s.participant_id = old.id)
     or exists (select 1 from public.settlements st
                where st.from_participant_id = old.id or st.to_participant_id = old.id)
  then
    raise exception 'Participant % is attached to expenses or settlements and cannot be deleted. Deactivate them instead.', old.display_name
      using errcode = 'restrict_violation';
  end if;
  return old;
end;
$$;

create trigger participants_block_attached_delete
  before delete on public.participants
  for each row execute function public.prevent_attached_participant_delete();
