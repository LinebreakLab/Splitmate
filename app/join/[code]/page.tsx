import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default async function JoinByCodePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 py-12">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
        <ArrowLeft className="h-4 w-4" /> Home
      </Link>
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold">You&apos;re invited</h1>
        <p className="text-muted-foreground">
          You&apos;ve been invited to an event with code{' '}
          <span className="font-mono font-semibold text-foreground">{code}</span>.
        </p>
      </div>
      <Card>
        <CardContent className="pt-5 text-sm text-muted-foreground">
          Sign in to view this event. The read-only guest view opens in the next update.
        </CardContent>
      </Card>
      <Button asChild size="lg">
        <Link href="/auth">Sign in to continue</Link>
      </Button>
    </main>
  );
}
