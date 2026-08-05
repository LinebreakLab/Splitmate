import Link from 'next/link';
import { getEventOverview } from '@/lib/data/event';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ParticipantAvatar } from '@/components/shared/participant-avatar';
import { Money, BalanceAmount } from '@/components/shared/money';
import { EmptyState } from '@/components/shared/empty-state';
import { Scale } from 'lucide-react';

export default async function BalancesPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const overview = await getEventOverview(eventId);
  if (!overview) return null;

  const nameById = new Map(overview.participants.map((p) => [p.id, p.display_name]));
  const activeIds = new Set(overview.activeParticipants.map((p) => p.id));

  // Show active participants (and anyone inactive who still has a non-zero balance), creditors first.
  const rows = overview.balances
    .filter((b) => activeIds.has(b.participantId) || b.netCents !== 0)
    .sort((a, b) => b.netCents - a.netCents);

  const totalToSettle = rows
    .filter((b) => b.netCents > 0)
    .reduce((sum, b) => sum + b.netCents, 0);

  if (overview.totals.expenseCount === 0 && rows.every((r) => r.netCents === 0)) {
    return (
      <div className="pt-6">
        <EmptyState
          icon={Scale}
          title="Nothing to balance yet"
          description="Once expenses are added, everyone's paid, share and net balance show up here."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4 pt-2">
      <Card>
        <CardContent className="flex items-center justify-between gap-3 p-5">
          <div>
            <p className="text-sm text-muted-foreground">Still to settle</p>
            <p className="font-display text-3xl font-bold">
              <Money cents={totalToSettle} />
            </p>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href={`/events/${eventId}/settlements`}>
              <Scale className="h-4 w-4" /> Settle up
            </Link>
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-2">
        {rows.map((b) => {
          const inactive = !activeIds.has(b.participantId);
          return (
            <Card key={b.participantId}>
              <CardContent className="flex items-center gap-3 p-4">
                <ParticipantAvatar
                  name={nameById.get(b.participantId) ?? '?'}
                  colorKey={b.participantId}
                  inactive={inactive}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {nameById.get(b.participantId) ?? 'Unknown'}
                    {inactive && <span className="ml-1 text-xs text-muted-foreground">(inactive)</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Paid <Money cents={b.totalPaidCents} /> · Share <Money cents={b.totalShareCents} />
                  </p>
                </div>
                <div className="text-right">
                  <BalanceAmount cents={b.netCents} className="text-base" />
                  <p className="text-xs text-muted-foreground">
                    {b.netCents === 0 ? 'settled' : b.netCents > 0 ? 'gets back' : 'owes'}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
