# Stage 6 — review report

A pass over the whole app looking for calculation errors, security gaps, mobile
UX issues, validation holes, accessibility problems, and type/runtime bugs. This
records what was checked, what was fixed, and what remains as a known limitation.

## Fixed in this pass

1. **Cross-event data integrity (server-side guard).**
   `saveExpense` now verifies that the payer and every person in the split are
   participants of *this* event before writing, and `recordSettlement` verifies
   both parties belong to the event. RLS authorises *who* can write, but didn't
   stop a crafted request from referencing a participant from another event;
   these guards close that gap.

2. **Safer split writes.**
   Replacing an expense's splits previously did delete-then-insert, which briefly
   left the expense with no splits and risked data loss if the insert failed.
   It's now an **upsert keyed on `(expense_id, participant_id)` followed by a
   prune** of anyone no longer in the split — the expense always has a complete,
   consistent set of splits.

3. **Editing no longer silently drops a deactivated participant.**
   If someone who was part of an expense is later deactivated, the edit form now
   still includes them (union of active participants and those already on the
   expense), so re-saving can't quietly re-split the expense among fewer people
   and unbalance it.

4. **Amount bound.** Expense amounts are capped at a sane maximum to catch typos
   and avoid absurd values.

5. **Accessibility.** The segmented control (split method / expense-vs-refund)
   now uses proper `radiogroup`/`radio` semantics with labels; icon-only buttons
   carry `aria-label`s; dialogs and drawers have titles.

6. **Receipt filename hardening.** The uploaded file extension is sanitised, and
   the storage path is always `receipts/<event_id>/…` so the bucket's
   editor-only write policy applies.

## Checked and confirmed sound

- **Money engine.** 49 unit tests pass, including a 5,000-iteration rounding
  property test (no cent ever lost), exact replication of the seed event's net
  balances, the brief's settlement example, and new regressions for a
  refund combined with a weighted split and for partial recorded payments. Net
  balances always sum to exactly zero.
- **Authorisation.** Every create/update/delete path requires `can_edit_event`
  (owner/editor); reads require event membership; receipt writes are restricted
  to editors by a path-based storage policy. Viewers are additionally gated in
  the UI.
- **Validation.** All writes run through zod schemas plus the money engine's
  semantic checks, on the server, regardless of what the client sends.

## Known limitations / recommended follow-ups

These are deliberate scope choices, not regressions:

- **Two-step writes aren't a single transaction.** The upsert+prune removes the
  zero-split window, but saving an expense is still two statements. For full
  atomicity under concurrent editors, move the expense+splits write into one
  Postgres `SECURITY DEFINER` RPC. Same applies to `convertItemToExpense`
  (expense insert + item link): if the link update failed after the expense
  saved, an item could in principle be converted twice.
- **Guest (join-by-code) view is stubbed.** The `resolve_invitation_code`
  function and read-only RLS exist, but the guest-facing screen isn't built yet.
- **Single currency.** The app assumes AUD (per the brief). `events.currency`
  exists in the schema but isn't surfaced in the UI.
- **Expense date uses the device's UTC date** via `toISOString()`, which can be
  a day off late at night in Australian time. Minor; switch to a local-date
  helper if it matters.

## How to verify end to end

The app is fully typechecked and builds cleanly, but hasn't been run against a
live Supabase instance here. To exercise the real flows: create a Supabase
project, run `supabase/migrations/*` (and optionally `supabase/seed.sql`), set
`.env.local` from `.env.example`, then `npm run dev`.
