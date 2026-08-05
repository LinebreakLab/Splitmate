'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { ArrowRight, Check, PartyPopper, Plus, Undo2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ParticipantAvatar } from '@/components/shared/participant-avatar';
import { Money } from '@/components/shared/money';
import { EmptyState } from '@/components/shared/empty-state';
import { recordSettlement, deleteSettlement } from '@/lib/actions/settlements';
import { parseDollarsToCents } from '@/lib/money';

interface Transfer {
  fromId: string;
  toId: string;
  amountCents: number;
}
interface Recorded extends Transfer {
  id: string;
  markedPaidAt: string | null;
}

export function SettlementsView({
  eventId,
  suggestions,
  recorded,
  participantNames,
  activeParticipants,
  canEdit,
}: {
  eventId: string;
  suggestions: Transfer[];
  recorded: Recorded[];
  participantNames: { id: string; name: string }[];
  activeParticipants: { id: string; name: string }[];
  canEdit: boolean;
}) {
  const nameById = new Map(participantNames.map((p) => [p.id, p.name]));
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);

  const totalRemaining = suggestions.reduce((s, t) => s + t.amountCents, 0);

  async function markPaid(t: Transfer) {
    const key = `${t.fromId}-${t.toId}-${t.amountCents}`;
    setPendingKey(key);
    const res = await recordSettlement({
      eventId,
      fromParticipantId: t.fromId,
      toParticipantId: t.toId,
      amountCents: t.amountCents,
    });
    setPendingKey(null);
    if (res.ok) toast.success('Payment recorded');
    else toast.error(res.error);
  }

  async function undo(id: string) {
    setPendingKey(id);
    const res = await deleteSettlement(eventId, id);
    setPendingKey(null);
    if (res.ok) toast.success('Payment undone');
    else toast.error(res.error);
  }

  const allSettled = suggestions.length === 0;

  return (
    <div className="space-y-5 pt-2">
      <div className="flex items-center justify-between px-1">
        <h1 className="font-display text-2xl font-bold">Settle up</h1>
        {canEdit && (
          <Button size="sm" variant="outline" onClick={() => setManualOpen(true)}>
            <Plus className="h-4 w-4" /> Record
          </Button>
        )}
      </div>

      {allSettled ? (
        <EmptyState
          icon={PartyPopper}
          title="All square!"
          description="Everyone's settled up. Nothing to transfer right now."
        />
      ) : (
        <>
          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-sm text-muted-foreground">Left to settle</p>
                <p className="font-display text-3xl font-bold">
                  <Money cents={totalRemaining} />
                </p>
              </div>
              <p className="text-right text-xs text-muted-foreground">
                {suggestions.length} {suggestions.length === 1 ? 'transfer' : 'transfers'} clears it
              </p>
            </CardContent>
          </Card>

          <div className="space-y-2">
            <p className="px-1 text-sm font-medium text-muted-foreground">Suggested transfers</p>
            {suggestions.map((t) => {
              const key = `${t.fromId}-${t.toId}-${t.amountCents}`;
              return (
                <Card key={key}>
                  <CardContent className="flex items-center gap-3 p-4">
                    <TransferFaces
                      fromName={nameById.get(t.fromId) ?? '?'}
                      toName={nameById.get(t.toId) ?? '?'}
                      fromId={t.fromId}
                      toId={t.toId}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">
                        <span className="font-medium">{nameById.get(t.fromId)}</span> pays{' '}
                        <span className="font-medium">{nameById.get(t.toId)}</span>
                      </p>
                      <Money cents={t.amountCents} className="font-display text-lg font-semibold" />
                    </div>
                    {canEdit && (
                      <Button size="sm" onClick={() => markPaid(t)} disabled={pendingKey === key}>
                        <Check className="h-4 w-4" /> Mark paid
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {recorded.length > 0 && (
        <div className="space-y-2">
          <p className="px-1 text-sm font-medium text-muted-foreground">Recorded payments</p>
          <Card>
            <CardContent className="divide-y divide-border py-1">
              {recorded.map((r) => (
                <div key={r.id} className="flex items-center gap-3 py-3">
                  <TransferFaces
                    fromName={nameById.get(r.fromId) ?? '?'}
                    toName={nameById.get(r.toId) ?? '?'}
                    fromId={r.fromId}
                    toId={r.toId}
                    small
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">
                      <span className="font-medium">{nameById.get(r.fromId)}</span>
                      {' → '}
                      <span className="font-medium">{nameById.get(r.toId)}</span>
                    </p>
                    <Money cents={r.amountCents} className="text-sm text-muted-foreground" />
                  </div>
                  {canEdit && (
                    <button
                      onClick={() => undo(r.id)}
                      disabled={pendingKey === r.id}
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                    >
                      <Undo2 className="h-3.5 w-3.5" /> Undo
                    </button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {canEdit && (
        <ManualPaymentDialog
          eventId={eventId}
          open={manualOpen}
          onOpenChange={setManualOpen}
          participants={activeParticipants}
        />
      )}
    </div>
  );
}

function TransferFaces({
  fromName,
  toName,
  fromId,
  toId,
  small,
}: {
  fromName: string;
  toName: string;
  fromId: string;
  toId: string;
  small?: boolean;
}) {
  const size = small ? 'h-7 w-7' : 'h-9 w-9';
  return (
    <div className="flex shrink-0 items-center">
      <ParticipantAvatar name={fromName} colorKey={fromId} className={size} />
      <ArrowRight className="mx-0.5 h-3.5 w-3.5 text-muted-foreground" />
      <ParticipantAvatar name={toName} colorKey={toId} className={size} />
    </div>
  );
}

function ManualPaymentDialog({
  eventId,
  open,
  onOpenChange,
  participants,
}: {
  eventId: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  participants: { id: string; name: string }[];
}) {
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    const cents = parseDollarsToCents(amount);
    if (cents == null || cents <= 0) return toast.error('Enter a valid amount.');
    if (!fromId || !toId) return toast.error('Choose who paid whom.');
    if (fromId === toId) return toast.error('A payment needs two different people.');
    setBusy(true);
    const res = await recordSettlement({
      eventId,
      fromParticipantId: fromId,
      toParticipantId: toId,
      amountCents: cents,
    });
    setBusy(false);
    if (res.ok) {
      toast.success('Payment recorded');
      setFromId('');
      setToId('');
      setAmount('');
      onOpenChange(false);
    } else toast.error(res.error);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record a payment</DialogTitle>
          <DialogDescription>Log money that&apos;s already changed hands.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>From</Label>
            <Select value={fromId} onValueChange={setFromId}>
              <SelectTrigger>
                <SelectValue placeholder="Who paid" />
              </SelectTrigger>
              <SelectContent>
                {participants.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>To</Label>
            <Select value={toId} onValueChange={setToId}>
              <SelectTrigger>
                <SelectValue placeholder="Who received" />
              </SelectTrigger>
              <SelectContent>
                {participants.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pay-amount">Amount</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">
                $
              </span>
              <Input
                id="pay-amount"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-8 tabular"
              />
            </div>
          </div>
        </div>
        <Button onClick={submit} disabled={busy}>
          {busy ? 'Recording…' : 'Record payment'}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
