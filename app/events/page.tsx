import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CalendarRange, Plus, PartyPopper } from 'lucide-react';
import { getMyEvents, getCurrentUserId } from '@/lib/data/event';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { formatDateRange } from '@/lib/format-date';

export default async function EventsPage() {
  const userId = await getCurrentUserId();
  if (!userId) redirect('/auth');

  const events = await getMyEvents();

  return (
    <main className="mx-auto min-h-dvh max-w-md px-4 pb-12 pt-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Your events</h1>
        <form action="/auth/signout" method="post">
          <button className="text-sm text-muted-foreground hover:text-foreground">Sign out</button>
        </form>
      </div>

      <div className="mt-6 space-y-3">
        {events.length === 0 ? (
          <EmptyState
            icon={PartyPopper}
            title="No events yet"
            description="Create one for your next trip, house share, or big group dinner."
            action={
              <Button asChild>
                <Link href="/events/new">
                  <Plus className="h-4 w-4" /> New event
                </Link>
              </Button>
            }
          />
        ) : (
          <>
            {events.map((event) => {
              const dateLabel = formatDateRange(event.start_date, event.end_date);
              return (
                <Link key={event.id} href={`/events/${event.id}`}>
                  <Card className="transition-colors hover:bg-muted/40">
                    <CardContent className="flex items-center gap-4 p-5">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <CalendarRange className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-lg font-semibold">{event.name}</p>
                        {dateLabel && <p className="text-sm text-muted-foreground">{dateLabel}</p>}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
            <Button asChild variant="outline" className="w-full">
              <Link href="/events/new">
                <Plus className="h-4 w-4" /> New event
              </Link>
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
