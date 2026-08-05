import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getEventOverview } from '@/lib/data/event';
import { BottomNav } from '@/components/layout/bottom-nav';
import { EventHeader } from '@/components/layout/event-header';
import { AddExpenseButton } from '@/components/expenses/add-expense-button';
import { formatDateRange } from '@/lib/format-date';

export default async function EventLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const overview = await getEventOverview(eventId);

  if (!overview) {
    // Either the event doesn't exist or it isn't visible to this user.
    const {
      data: { user },
    } = await (await createClient()).auth.getUser();
    redirect(user ? '/events' : '/auth');
  }

  // Saved groups for the "select by group" quick-picker.
  const supabase = await createClient();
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
    memberIds: (memberRows ?? [])
      .filter((m) => m.group_id === g.id)
      .map((m) => m.participant_id),
  }));

  const defaultPayerId =
    overview.participants.find((p) => p.profile_id === overview.currentUserId)?.id ??
    overview.activeParticipants[0]?.id ??
    null;

  const formParticipants = overview.activeParticipants.map((p) => ({
    id: p.id,
    display_name: p.display_name,
  }));
  const formCategories = overview.categories.map((c) => ({ id: c.id, name: c.name }));

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <EventHeader
        eventId={eventId}
        name={overview.event.name}
        dateLabel={formatDateRange(overview.event.start_date, overview.event.end_date)}
        invitationCode={overview.event.invitation_code}
      />

      <main className="flex-1 px-4 pb-40 pt-2">{children}</main>

      {overview.canEdit && (
        <AddExpenseButton
          eventId={eventId}
          participants={formParticipants}
          categories={formCategories}
          groups={groups}
          defaultPayerId={defaultPayerId}
        />
      )}
      <BottomNav eventId={eventId} />
    </div>
  );
}
