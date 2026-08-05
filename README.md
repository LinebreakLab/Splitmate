# SplitMate

Split group costs and settle up with the fewest transfers. Built for trips, BBQs and shared events.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind · Supabase (Postgres + Auth + Storage) · deployable to Vercel.

This is the **Stage 2** deliverable: a booting scaffold, the full database schema, security policies, and sample data. The interface is built in Stage 4.

---

## What's in here

```
splitmate/
├── app/                     Next.js routes (landing + placeholders for now)
├── components/ui/           Button, Card (shadcn-style)
├── lib/supabase/            Browser + server Supabase clients, DB types
├── supabase/
│   ├── migrations/
│   │   ├── 0001_schema.sql      All tables, constraints, triggers
│   │   └── 0002_security.sql    Helper functions, RLS policies, storage bucket
│   └── seed.sql                 "August Getaway 2026" sample data
└── ...config files
```

---

## Setup — the simple path (no command line for the database)

You'll do two things: set up Supabase (the database), then run the app.

### 1. Create a Supabase project

1. Go to **supabase.com**, sign in, and click **New project**.
2. Give it a name (e.g. `splitmate`), set a database password, pick the Sydney region, and create it. Wait ~2 minutes for it to finish.

### 2. Load the database

1. In your Supabase project, open the **SQL Editor** (left sidebar).
2. Open `supabase/migrations/0001_schema.sql` from this project, copy **all** of it, paste into the SQL editor, and click **Run**.
3. Do the same with `supabase/migrations/0002_security.sql`.
4. (Optional, recommended) Do the same with `supabase/seed.sql` to load the sample "August Getaway 2026" event.

Run them **in that order**. Each should finish with "Success. No rows returned."

### 3. Get your keys

1. In Supabase, go to **Project Settings → API**.
2. Copy the **Project URL** and the **anon public** key.
3. In this project, copy `.env.example` to a new file called `.env.local` and paste those two values in:

```
NEXT_PUBLIC_SUPABASE_URL=... your project URL ...
NEXT_PUBLIC_SUPABASE_ANON_KEY=... your anon public key ...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### 4. Run the app

```bash
npm install
npm run dev
```

Open **http://localhost:3000**. You'll see the landing page — the scaffold is live.

---

## Seeing the sample data

If you ran `seed.sql`, there's a demo event **"August Getaway 2026"** with 10 people and 6 expenses.
- Its invitation code is **`GETAWAY26`** (used by the guest-access join flow in Stage 4).
- A demo owner account exists: `hieu@example.com` / password `splitmate-demo` (if you enable email+password auth). Magic-link sign-in is the primary method and gets wired up in Stage 4.

---

## Setup — the command-line path (optional)

If you prefer the Supabase CLI: install it, then from this folder run `supabase start` (local stack) followed by `supabase db reset`, which applies both migrations and the seed automatically.

---

## Deploying to Vercel (later)

When the UI is ready in Stage 4: push this folder to GitHub, import it in Vercel, and add the same three environment variables in the Vercel project settings. That's the same flow you already use.

---

## Notes on the design decisions

- **Money is stored as integer cents** (`bigint`), never floating point. `$128.89` is stored as `12889`.
- **Refunds** are entered as a positive amount with `transaction_type = 'refund'`; the app negates them when computing balances.
- **Suggested settlements are never stored** — they're computed live from current balances. Only payments you actually mark as paid become rows in the `settlements` table, so your expense history is never rewritten when you settle up.
- **Security** lives in the database via Row Level Security: you can only read an event you're a member of (or a valid guest code), and only owners/editors can change anything. Participants attached to expenses can't be deleted, only deactivated.

---

## Money engine (Stage 3)

The financial core lives in `lib/money/` and is pure TypeScript with no UI or
database dependencies, so it can be tested exhaustively on its own:

- `distribute.ts` — largest-remainder rounding in exact BigInt arithmetic
- `splits.ts` — equal / weighted / exact / percentage split methods + validation
- `balances.ts` — total paid, total share, net balance (refund-aware)
- `settlements.ts` — apply recorded payments, then greedy debtor/creditor matching
- `format.ts` — AUD currency formatting and input parsing

Run the tests:

```bash
npm test
```

46 tests cover equal/weighted/exact/percentage splits, currency rounding (incl. a
5,000-case property test that no cent is ever lost), balance calculations, the
worked settlement example from the brief, payer-included and payer-excluded
cases, multiple debtors/creditors, fully settled events, editing an expense, and
recording completed settlements. The suite also replicates the seed event and
asserts the net balances match what the database produced, to the cent.

The same rules run on the client (live form preview) and server (before writes)
via `lib/validation/expense.ts`, so an invalid split can't slip through.

---

## App interface (Stage 4)

The mobile-first UI is built with the App Router. Every screen lives under a
single event shell (`app/events/[eventId]/layout.tsx`) with a sticky
"Add expense" button and bottom navigation.

Design system: a warm "shared table" palette (sand paper, pine ink, amber),
Fraunces for display + Inter for UI (both self-hosted, no runtime font fetch),
tabular figures for all money, and a dashed receipt-tear divider as the
signature motif. Tokens live in `app/globals.css`; primitives in
`components/ui/`.

Screens:
- **Dashboard** — your personal balance hero, group totals, quick actions, recent expenses.
- **Expenses** — searchable, filterable list with edit (drawer) and delete.
- **Add / edit expense** — the centrepiece: all four split methods with a
  live, engine-driven preview that shows each person's share and validates in
  real time before you can save.
- **Balances** — per-person paid / share / net, creditors first.
- **People** — add, rename, deactivate/reactivate, remove (blocked when someone
  is attached to history).

Auth is passwordless (Supabase magic link) with session refresh in middleware.
All writes go through server actions in `lib/actions/` that **re-run the money
engine server-side**, so the numbers written to the database never come from the
client. Reads and balance computation live in `lib/data/event.ts`.

### Running it
1. Create a Supabase project and run the migrations in `supabase/migrations/`
   (and optionally `supabase/seed.sql`).
2. Copy `.env.example` to `.env.local` and fill in your project URL + anon key
   and `NEXT_PUBLIC_SITE_URL`.
3. `npm install && npm run dev`.

> The interface is fully typechecked and builds cleanly, but it hasn't been
> run against a live Supabase instance in this environment — connect your own
> project to exercise the end-to-end flows. Stage 6 is a dedicated review pass.

---

## Settlements, shopping & receipts (Stage 5)

**Settle up** (`/events/[eventId]/settlements`) shows the shortest set of
suggested transfers, computed live from outstanding balances. Marking one paid
records a settlement row (via `lib/actions/settlements.ts`) which shifts the
outstanding balances without touching any expense history; recorded payments can
be undone, and any payment can be logged manually. Reachable from the dashboard
and the balances screen.

**Shopping list** (`/events/[eventId]/shopping`) groups items by category with
estimated/actual cost and an optional "who's buying" assignee. Tick items off,
then turn any item into an expense — "Add as expense" splits it equally across
everyone active and links the item so it can't be double-counted
(`lib/actions/shopping.ts`, reusing the money engine + `saveExpense`).

**Receipts** attach to an expense from the expense form: the image uploads
straight to the public `receipts/<event_id>/…` storage bucket (RLS restricts
writes to editors), and a paperclip shows on any expense that has one.

> As with Stage 4, this is verified by typecheck + build; the storage upload and
> settlement flows need a live Supabase project to exercise end to end.

---

## Review pass (Stage 6)

A full audit of calculations, security, validation, accessibility and mobile UX.
Fixes in this pass: server-side cross-event integrity guards on expense and
settlement writes; safer upsert+prune split replacement (no zero-split window);
edit forms retain since-deactivated participants so splits can't be silently
unbalanced; a sane amount cap; radiogroup semantics for the segmented control;
and receipt filename/path hardening. Full details, including known limitations
and recommended follow-ups, are in `docs/STAGE6_REVIEW.md`.
