import Link from 'next/link';
import { ArrowRight, Receipt, Scale, ShoppingCart, Users } from 'lucide-react';
import { getEventOverview, findMyParticipant } from '@/lib/data/event';
import { Card, CardContent } from '@/components/ui/card';
import { Money } from '@/components/shared/money';
import { ExpenseItem } from '@/components/expenses/expense-item';
import { EmptyState } from '@/components/shared/empty-state';
import { formatCents } from '@/lib/money';

export default async function DashboardPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const overview = await getEventOverview(eventId);
  if (!overview) return null; // layout handles redirect

  const nameById = new Map(overview.participants.map((p) => [p.id, p.display_name]));
  const categoryById = new Map(overview.categories.map((c) => [c.id, c.name]));

  const me = findMyParticipant(overview);
  const myOutstanding =
    me != null
      ? overview.outstanding.find((o) => o.participantId === me.id)?.outstandingCents ?? 0
      : null;

  const recent = overview.expenses.slice(0, 4);
  const unsettled = overview.outstanding.filter((o) => o.outstandingCents !== 0).length;

  return (
    <div className="space-y-5 pt-2">
      {/* Personal balance hero */}
      <Card className="overflow-hidden">
        <CardContent className="p-6">
          {myOutstanding == null ? (
            <div>
              <p className="text-sm text-muted-foreground">Group total</p>
              <p className="font-display text-4xl font-bold">
                <Money cents={overview.totals.spendCents} />
              </p>
            </div>
          ) : (
            <div>
              <p className="text-sm text-muted-foreground">
                {myOutstanding === 0 ? "You're all settled" : myOutstanding > 0 ? 'You get back' : 'You owe'}
              </p>
              <p
                className={`font-display text-5xl font-bold tabular ${
                  myOutstanding === 0
                    ? 'text-foreground'
                    : myOutstanding > 0
                      ? 'text-receive'
                      : 'text-owe'
                }`}
              >
                {formatCents(Math.abs(myOutstanding))}
              </p>
            </div>
          )}

          <div className="receipt-tear my-5" />

          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat label="Spent" value={<Money cents={overview.totals.spendCents} />} />
            <Stat label="Expenses" value={String(overview.totals.expenseCount)} />
            <Stat label="People" value={String(overview.totals.participantCount)} />
          </div>
        </CardContent>
      </Card>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3">
        <QuickAction href={`/events/${eventId}/settlements`} icon={Scale} label="Settle up"
          hint={unsettled ? `${unsettled} unsettled` : 'All square'} />
        <QuickAction href={`/events/${eventId}/shopping`} icon={ShoppingCart} label="Shopping list" hint="Plan & buy" />
      </div>

      {/* Recent expenses */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-display text-lg font-semibold">Recent</h2>
          <Link href={`/events/${eventId}/expenses`} className="text-sm font-medium text-primary">
            See all
          </Link>
        </div>
        {recent.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No expenses yet"
            description="Tap “Add expense” to log the first one."
          />
        ) : (
          <Card>
            <CardContent className="divide-y divide-border py-1">
              {recent.map((expense) => (
                <ExpenseItem
                  key={expense.id}
                  expense={expense}
                  payerName={nameById.get(expense.paid_by_participant_id) ?? 'Someone'}
                  categoryName={expense.category_id ? categoryById.get(expense.category_id) : null}
                />
              ))}
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="font-display text-lg font-semibold tabular">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function QuickAction({
  href,
  icon: Icon,
  label,
  hint,
}: {
  href: string;
  icon: typeof Users;
  label: string;
  hint: string;
}) {
  return (
    <Link href={href}>
      <Card className="h-full transition-colors hover:bg-muted/50">
        <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <p className="flex items-center gap-1 font-medium">
              {label} <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
            </p>
            <p className="text-xs text-muted-foreground">{hint}</p>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
