-- =============================================================================
-- SplitMate — 0002 security (helper functions + Row Level Security)
--
-- All membership checks live in SECURITY DEFINER functions. Because these run
-- with the definer's privileges they bypass RLS internally, which prevents the
-- classic "events references participants references events" recursion.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Membership + role helpers
-- -----------------------------------------------------------------------------
create or replace function public.is_event_member(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.events e
    where e.id = p_event_id and e.owner_id = auth.uid()
  ) or exists (
    select 1 from public.participants p
    where p.event_id = p_event_id
      and p.profile_id = auth.uid()
      and p.is_active
  );
$$;

create or replace function public.event_role(p_event_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when exists (
      select 1 from public.events e
      where e.id = p_event_id and e.owner_id = auth.uid()
    ) then 'owner'
    else (
      select p.access_role
      from public.participants p
      where p.event_id = p_event_id
        and p.profile_id = auth.uid()
        and p.is_active
      limit 1
    )
  end;
$$;

create or replace function public.can_edit_event(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.event_role(p_event_id) in ('owner', 'editor');
$$;

-- Expense-scoped helpers (expense_splits has no event_id of its own).
create or replace function public.can_read_expense(p_expense_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_event_member(
    (select e.event_id from public.expenses e where e.id = p_expense_id)
  );
$$;

create or replace function public.can_edit_expense(p_expense_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.can_edit_event(
    (select e.event_id from public.expenses e where e.id = p_expense_id)
  );
$$;

-- Group-scoped helpers (participant_group_members has no event_id of its own).
create or replace function public.can_read_group(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_event_member(
    (select g.event_id from public.participant_groups g where g.id = p_group_id)
  );
$$;

create or replace function public.can_edit_group(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.can_edit_event(
    (select g.event_id from public.participant_groups g where g.id = p_group_id)
  );
$$;

-- A profile is visible to you if it's your own, or you share an event with it.
create or replace function public.profile_shares_event(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.participants mine
    join public.participants theirs on theirs.event_id = mine.event_id
    where mine.profile_id = auth.uid()
      and theirs.profile_id = p_profile_id
  ) or exists (
    select 1
    from public.events e
    join public.participants p on p.event_id = e.id
    where e.owner_id = auth.uid() and p.profile_id = p_profile_id
  );
$$;

-- -----------------------------------------------------------------------------
-- Guest read: resolve an invitation code to a small event snapshot.
-- Callable by anonymous visitors. Only returns data when the code is valid AND
-- guest access is enabled, OR the caller is already a member. Read-only.
-- -----------------------------------------------------------------------------
create or replace function public.resolve_invitation_code(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case
    when e.id is null then null
    when e.guest_access_enabled or public.is_event_member(e.id)
      then jsonb_build_object(
        'id', e.id,
        'name', e.name,
        'description', e.description,
        'currency', e.currency,
        'start_date', e.start_date,
        'end_date', e.end_date,
        'guest_access_enabled', e.guest_access_enabled
      )
    else null
  end
  from (select * from public.events where invitation_code = upper(trim(p_code))) e;
$$;

grant execute on function public.resolve_invitation_code(text) to anon, authenticated;

-- =============================================================================
-- Enable RLS on every table
-- =============================================================================
alter table public.profiles                  enable row level security;
alter table public.events                     enable row level security;
alter table public.participants               enable row level security;
alter table public.categories                 enable row level security;
alter table public.expenses                   enable row level security;
alter table public.expense_splits             enable row level security;
alter table public.settlements                enable row level security;
alter table public.participant_groups         enable row level security;
alter table public.participant_group_members  enable row level security;
alter table public.shopping_categories        enable row level security;
alter table public.shopping_items             enable row level security;

-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------
create policy profiles_select on public.profiles
  for select using (id = auth.uid() or public.profile_shares_event(id));
create policy profiles_insert on public.profiles
  for insert with check (id = auth.uid());
create policy profiles_update on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- -----------------------------------------------------------------------------
-- events
-- -----------------------------------------------------------------------------
create policy events_select on public.events
  for select using (public.is_event_member(id));
create policy events_insert on public.events
  for insert with check (owner_id = auth.uid());
create policy events_update on public.events
  for update using (public.can_edit_event(id)) with check (public.can_edit_event(id));
create policy events_delete on public.events
  for delete using (owner_id = auth.uid());

-- -----------------------------------------------------------------------------
-- participants
-- -----------------------------------------------------------------------------
create policy participants_select on public.participants
  for select using (public.is_event_member(event_id));
create policy participants_insert on public.participants
  for insert with check (public.can_edit_event(event_id));
create policy participants_update on public.participants
  for update using (public.can_edit_event(event_id)) with check (public.can_edit_event(event_id));
create policy participants_delete on public.participants
  for delete using (public.can_edit_event(event_id));

-- -----------------------------------------------------------------------------
-- categories
-- -----------------------------------------------------------------------------
create policy categories_select on public.categories
  for select using (public.is_event_member(event_id));
create policy categories_cud on public.categories
  for all using (public.can_edit_event(event_id)) with check (public.can_edit_event(event_id));

-- -----------------------------------------------------------------------------
-- expenses
-- -----------------------------------------------------------------------------
create policy expenses_select on public.expenses
  for select using (public.is_event_member(event_id));
create policy expenses_cud on public.expenses
  for all using (public.can_edit_event(event_id)) with check (public.can_edit_event(event_id));

-- -----------------------------------------------------------------------------
-- expense_splits (scoped through parent expense)
-- -----------------------------------------------------------------------------
create policy expense_splits_select on public.expense_splits
  for select using (public.can_read_expense(expense_id));
create policy expense_splits_cud on public.expense_splits
  for all using (public.can_edit_expense(expense_id)) with check (public.can_edit_expense(expense_id));

-- -----------------------------------------------------------------------------
-- settlements
-- -----------------------------------------------------------------------------
create policy settlements_select on public.settlements
  for select using (public.is_event_member(event_id));
create policy settlements_cud on public.settlements
  for all using (public.can_edit_event(event_id)) with check (public.can_edit_event(event_id));

-- -----------------------------------------------------------------------------
-- participant_groups + members
-- -----------------------------------------------------------------------------
create policy groups_select on public.participant_groups
  for select using (public.is_event_member(event_id));
create policy groups_cud on public.participant_groups
  for all using (public.can_edit_event(event_id)) with check (public.can_edit_event(event_id));

create policy group_members_select on public.participant_group_members
  for select using (public.can_read_group(group_id));
create policy group_members_cud on public.participant_group_members
  for all using (public.can_edit_group(group_id)) with check (public.can_edit_group(group_id));

-- -----------------------------------------------------------------------------
-- shopping list
-- -----------------------------------------------------------------------------
create policy shopping_categories_select on public.shopping_categories
  for select using (public.is_event_member(event_id));
create policy shopping_categories_cud on public.shopping_categories
  for all using (public.can_edit_event(event_id)) with check (public.can_edit_event(event_id));

create policy shopping_items_select on public.shopping_items
  for select using (public.is_event_member(event_id));
create policy shopping_items_cud on public.shopping_items
  for all using (public.can_edit_event(event_id)) with check (public.can_edit_event(event_id));

-- =============================================================================
-- Receipt image storage
--   Files are stored under  receipts/<event_id>/<filename>
--   Public read (so guest viewers can see receipts); writes restricted to
--   event editors, keyed off the event_id in the first path segment.
-- =============================================================================
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', true)
on conflict (id) do nothing;

create policy receipts_read on storage.objects
  for select using (bucket_id = 'receipts');

create policy receipts_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'receipts'
    and public.can_edit_event(((storage.foldername(name))[1])::uuid)
  );

create policy receipts_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'receipts'
    and public.can_edit_event(((storage.foldername(name))[1])::uuid)
  );

create policy receipts_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'receipts'
    and public.can_edit_event(((storage.foldername(name))[1])::uuid)
  );
