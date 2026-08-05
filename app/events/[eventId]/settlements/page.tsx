import { getEventOverview } from '@/lib/data/event';
import { suggestSettlements } from '@/lib/money';
import { SettlementsView } from '@/components/settlements/settlements-view';

export default async function SettlementsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const overview = await getEventOverview(eventId);
  if (!overview) return null;

  const suggestions = suggestSettlements(overview.outstanding).map((s) => ({
    fromId: s.fromParticipantId,
    toId: s.toParticipantId,
    amountCents: s.amountCents,
  }));

  const recorded = [...overview.settlements]
    .sort((a, b) => (b.marked_paid_at ?? b.created_at).localeCompare(a.marked_paid_at ?? a.created_at))
    .map((s) => ({
      id: s.id,
      fromId: s.from_participant_id,
      toId: s.to_participant_id,
      amountCents: s.amount_cents,
      markedPaidAt: s.marked_paid_at,
    }));

  return (
    <SettlementsView
      eventId={eventId}
      suggestions={suggestions}
      recorded={recorded}
      participantNames={overview.participants.map((p) => ({ id: p.id, name: p.display_name }))}
      activeParticipants={overview.activeParticipants.map((p) => ({ id: p.id, name: p.display_name }))}
      canEdit={overview.canEdit}
    />
  );
}
