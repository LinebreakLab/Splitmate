import { getEventOverview } from '@/lib/data/event';
import {
  ParticipantsManager,
  type ParticipantRowData,
} from '@/components/participants/participants-manager';

export default async function ParticipantsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const overview = await getEventOverview(eventId);
  if (!overview) return null;

  const netById = new Map(overview.balances.map((b) => [b.participantId, b.netCents]));

  const rows: ParticipantRowData[] = overview.participants.map((p) => ({
    id: p.id,
    display_name: p.display_name,
    email: p.email,
    access_role: p.access_role,
    is_active: p.is_active,
    netCents: netById.get(p.id) ?? 0,
  }));

  return <ParticipantsManager eventId={eventId} participants={rows} canEdit={overview.canEdit} />;
}
