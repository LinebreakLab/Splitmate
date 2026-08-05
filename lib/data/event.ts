import { createClient } from '@/lib/supabase/server';
import {
  computeBalances,
  computeOutstanding,
  type Balance,
  type ExpenseForBalance,
  type Outstanding,
} from '@/lib/money';
import type { AccessRole, Database } from '@/lib/supabase/types';

type EventRow = Database['public']['Tables']['events']['Row'];
type ParticipantRow = Database['public']['Tables']['participants']['Row'];
type CategoryRow = Database['public']['Tables']['categories']['Row'];
type ExpenseRow = Database['public']['Tables']['expenses']['Row'];
type SplitRow = Database['public']['Tables']['expense_splits']['Row'];
type SettlementRow = Database['public']['Tables']['settlements']['Row'];

export interface ExpenseWithSplits extends ExpenseRow {
  splits: SplitRow[];
}

export interface EventOverview {
  event: EventRow;
  currentUserId: string | null;
  role: AccessRole | null;
  canEdit: boolean;
  participants: ParticipantRow[];
  activeParticipants: ParticipantRow[];
  categories: CategoryRow[];
  expenses: ExpenseWithSplits[];
  settlements: SettlementRow[];
  balances: Balance[];
  outstanding: Outstanding[];
  totals: { spendCents: number; expenseCount: number; participantCount: number };
}

export async function getCurrentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export async function getMyEvents(): Promise<EventRow[]> {
  const supabase = await createClient();
  // RLS limits this to events the user owns or participates in.
  const { data } = await supabase.from('events').select('*').order('created_at', { ascending: false });
  return data ?? [];
}

/**
 * Fetch everything a set of event screens needs, and compute balances +
 * outstanding positions with the money engine. Returns null if the event is not
 * visible to the current user (RLS) or does not exist.
 */
export async function getEventOverview(eventId: string): Promise<EventOverview | null> {
  const supabase = await createClient();

  const [{ data: event }, { data: userData }] = await Promise.all([
    supabase.from('events').select('*').eq('id', eventId).maybeSingle(),
    supabase.auth.getUser(),
  ]);
  if (!event) return null;

  const currentUserId = userData.user?.id ?? null;

  const [participantsRes, categoriesRes, expensesRes, settlementsRes] = await Promise.all([
    supabase.from('participants').select('*').eq('event_id', eventId).order('created_at'),
    supabase.from('categories').select('*').eq('event_id', eventId).order('sort_order'),
    supabase
      .from('expenses')
      .select('*')
      .eq('event_id', eventId)
      .order('expense_date', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false }),
    supabase.from('settlements').select('*').eq('event_id', eventId).eq('status', 'paid'),
  ]);

  const participants = participantsRes.data ?? [];
  const categories = categoriesRes.data ?? [];
  const expenseRows = expensesRes.data ?? [];
  const settlements = settlementsRes.data ?? [];

  // Fetch all splits for these expenses in one query, then group.
  const expenseIds = expenseRows.map((e) => e.id);
  let splits: SplitRow[] = [];
  if (expenseIds.length > 0) {
    const { data } = await supabase.from('expense_splits').select('*').in('expense_id', expenseIds);
    splits = data ?? [];
  }
  const splitsByExpense = new Map<string, SplitRow[]>();
  for (const s of splits) {
    const arr = splitsByExpense.get(s.expense_id) ?? [];
    arr.push(s);
    splitsByExpense.set(s.expense_id, arr);
  }
  const expenses: ExpenseWithSplits[] = expenseRows.map((e) => ({
    ...e,
    splits: splitsByExpense.get(e.id) ?? [],
  }));

  // Balances via the engine.
  const participantIds = participants.map((p) => p.id);
  const forBalance: ExpenseForBalance[] = expenses.map((e) => ({
    payerParticipantId: e.paid_by_participant_id,
    amountCents: e.amount_cents,
    transactionType: e.transaction_type,
    allocations: e.splits.map((s) => ({
      participantId: s.participant_id,
      allocatedCents: s.allocated_cents,
    })),
  }));
  const balances = computeBalances(participantIds, forBalance);
  const outstanding = computeOutstanding(
    balances,
    settlements.map((s) => ({
      fromParticipantId: s.from_participant_id,
      toParticipantId: s.to_participant_id,
      amountCents: s.amount_cents,
    })),
  );

  // Current user's role.
  let role: AccessRole | null = null;
  if (currentUserId && event.owner_id === currentUserId) {
    role = 'owner';
  } else if (currentUserId) {
    const mine = participants.find((p) => p.profile_id === currentUserId && p.is_active);
    role = (mine?.access_role as AccessRole) ?? null;
  }
  const canEdit = role === 'owner' || role === 'editor';

  const spendCents = expenses
    .filter((e) => e.transaction_type === 'expense')
    .reduce((sum, e) => sum + e.amount_cents, 0);

  return {
    event,
    currentUserId,
    role,
    canEdit,
    participants,
    activeParticipants: participants.filter((p) => p.is_active),
    categories,
    expenses,
    settlements,
    balances,
    outstanding,
    totals: {
      spendCents,
      expenseCount: expenses.filter((e) => e.transaction_type === 'expense').length,
      participantCount: participants.filter((p) => p.is_active).length,
    },
  };
}

/** Look up the current user's participant record for an event (for "your balance"). */
export function findMyParticipant(overview: EventOverview): ParticipantRow | null {
  if (!overview.currentUserId) return null;
  return (
    overview.participants.find((p) => p.profile_id === overview.currentUserId && p.is_active) ?? null
  );
}
