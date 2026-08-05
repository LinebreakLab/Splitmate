import { getEventOverview } from '@/lib/data/event';
import { ExpenseList } from '@/components/expenses/expense-list';

export default async function ExpensesPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const overview = await getEventOverview(eventId);
  if (!overview) return null;

  const supabase = await (await import('@/lib/supabase/server')).createClient();
  const { data: groupRows } = await supabase
    .from('participant_groups')
    .select('id, name')
    .eq('event_id', eventId);
  const { data: memberRows } = await supabase
    .from('participant_group_members')
    .select('group_id, participant_id');
  const groups = (groupRows ?? []).map((g) => ({
    id: g.id,
    name: g.name,
    memberIds: (memberRows ?? []).filter((m) => m.group_id === g.id).map((m) => m.participant_id),
  }));

  return (
    <div className="pt-2">
      <h1 className="px-1 pb-1 font-display text-2xl font-bold">Expenses</h1>
      <ExpenseList
        eventId={eventId}
        expenses={overview.expenses}
        participantNames={overview.participants.map((p) => ({ id: p.id, name: p.display_name }))}
        activeParticipants={overview.activeParticipants.map((p) => ({ id: p.id, display_name: p.display_name }))}
        categories={overview.categories.map((c) => ({ id: c.id, name: c.name }))}
        groups={groups}
        canEdit={overview.canEdit}
      />
    </div>
  );
}
