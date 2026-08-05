'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, Share2, Check } from 'lucide-react';
import { toast } from 'sonner';

export function EventHeader({
  eventId,
  name,
  dateLabel,
  invitationCode,
}: {
  eventId: string;
  name: string;
  dateLabel: string;
  invitationCode: string;
}) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/join/${invitationCode}`
        : `/join/${invitationCode}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: name, text: `Join "${name}" on SplitMate`, url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        toast.success('Invite link copied');
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* user dismissed share sheet */
    }
  }

  return (
    <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-border bg-background/90 px-4 py-3 backdrop-blur">
      <Link
        href="/events"
        className="-ml-1 flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
        aria-label="All events"
      >
        <ChevronLeft className="h-5 w-5" />
      </Link>
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-lg font-semibold leading-tight">{name}</h1>
        {dateLabel && <p className="truncate text-xs text-muted-foreground">{dateLabel}</p>}
      </div>
      <button
        onClick={share}
        className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
        aria-label="Share invite link"
      >
        {copied ? <Check className="h-5 w-5 text-receive" /> : <Share2 className="h-5 w-5" />}
      </button>
    </header>
  );
}
