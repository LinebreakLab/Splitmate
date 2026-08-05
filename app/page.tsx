import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/**
 * Landing page (Stage 2 scaffold).
 * Copy and structure are placeholder-quality; the full designed landing
 * arrives in Stage 4 alongside the design system.
 */
export default function LandingPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-8 px-6 py-12">
      <div className="space-y-3">
        <p className="text-sm font-medium uppercase tracking-widest text-primary">SplitMate</p>
        <h1 className="font-display text-4xl font-bold leading-tight">
          Split the trip. Settle in seconds.
        </h1>
        <p className="text-muted-foreground">
          Track who paid, who&apos;s in on each cost, and the shortest list of transfers to make
          everyone even. Made for group getaways, BBQs and shared events.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <Link href="/events/new" className={cn(buttonVariants({ size: 'lg' }))}>
          Create an event
        </Link>
        <Link href="/join" className={cn(buttonVariants({ size: 'lg', variant: 'outline' }))}>
          Join with a code
        </Link>
      </div>

      <Card>
        <CardContent className="space-y-2 pt-5 text-sm text-muted-foreground">
          <p className="flex gap-2"><span className="font-semibold text-foreground">1.</span> Add expenses as you go — split equally, by weight, exact amounts or percentages.</p>
          <p className="flex gap-2"><span className="font-semibold text-foreground">2.</span> See who owes what, updated instantly.</p>
          <p className="flex gap-2"><span className="font-semibold text-foreground">3.</span> Settle up with the fewest possible transfers.</p>
        </CardContent>
      </Card>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link href="/auth" className="font-medium text-primary">Sign in</Link>
      </p>
    </main>
  );
}
