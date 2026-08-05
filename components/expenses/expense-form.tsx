'use client';

import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Check, CircleSlash, Loader2, Paperclip, Users, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  computeAllocations,
  parseDollarsToCents,
  centsToInputString,
  formatCents,
  type SplitMethod,
  type SplitMember,
} from '@/lib/money';
import { saveExpense } from '@/lib/actions/expenses';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Segmented } from '@/components/ui/segmented';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ParticipantAvatar } from '@/components/shared/participant-avatar';
import { Money } from '@/components/shared/money';
import { cn } from '@/lib/utils';

export interface ExpenseFormParticipant {
  id: string;
  display_name: string;
}
export interface ExpenseFormGroup {
  id: string;
  name: string;
  memberIds: string[];
}
export interface ExpenseFormExisting {
  id: string;
  description: string;
  amount_cents: number;
  transaction_type: 'expense' | 'refund';
  category_id: string | null;
  paid_by_participant_id: string;
  split_method: SplitMethod;
  expense_date: string | null;
  notes: string | null;
  receipt_url: string | null;
  splits: {
    participant_id: string;
    is_included: boolean;
    weight: number | null;
    exact_cents: number | null;
    percentage: number | null;
  }[];
}

interface MemberState {
  included: boolean;
  weight: string;
  exact: string;
  percent: string;
}

const METHOD_OPTIONS: { value: SplitMethod; label: string }[] = [
  { value: 'equal', label: 'Equal' },
  { value: 'weighted', label: 'Weighted' },
  { value: 'exact', label: 'Exact' },
  { value: 'percentage', label: '%' },
];

export function ExpenseForm({
  eventId,
  participants,
  categories,
  groups = [],
  defaultPayerId,
  existing,
  onSaved,
}: {
  eventId: string;
  participants: ExpenseFormParticipant[];
  categories: { id: string; name: string }[];
  groups?: ExpenseFormGroup[];
  defaultPayerId?: string | null;
  existing?: ExpenseFormExisting;
  onSaved?: () => void;
}) {
  const initialMembers = useMemo<Record<string, MemberState>>(() => {
    const map: Record<string, MemberState> = {};
    for (const p of participants) {
      const split = existing?.splits.find((s) => s.participant_id === p.id);
      map[p.id] = {
        included: existing ? Boolean(split?.is_included) : true,
        weight: split?.weight != null ? String(split.weight) : '1',
        exact: split?.exact_cents != null ? centsToInputString(split.exact_cents) : '',
        percent: split?.percentage != null ? String(split.percentage) : '',
      };
    }
    return map;
  }, [participants, existing]);

  const [description, setDescription] = useState(existing?.description ?? '');
  const [amountStr, setAmountStr] = useState(
    existing ? centsToInputString(existing.amount_cents) : '',
  );
  const [categoryId, setCategoryId] = useState(existing?.category_id ?? '');
  const [payerId, setPayerId] = useState(
    existing?.paid_by_participant_id ?? defaultPayerId ?? participants[0]?.id ?? '',
  );
  const [txType, setTxType] = useState<'expense' | 'refund'>(existing?.transaction_type ?? 'expense');
  const [method, setMethod] = useState<SplitMethod>(existing?.split_method ?? 'equal');
  const [date, setDate] = useState(existing?.expense_date ?? new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [members, setMembers] = useState(initialMembers);
  const [saving, setSaving] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(existing?.receipt_url ?? null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleReceiptFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('That image is over 10MB — try a smaller one.');
      return;
    }
    setUploading(true);
    try {
      const supabase = createClient();
      const rawExt = file.name.split('.').pop()?.toLowerCase() ?? '';
      const ext = rawExt.replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
      // Path must start with the event id so storage RLS can authorise the write.
      const path = `${eventId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from('receipts').upload(path, file, {
        cacheControl: '3600',
        upsert: false,
      });
      if (error) throw error;
      const { data } = supabase.storage.from('receipts').getPublicUrl(path);
      setReceiptUrl(data.publicUrl);
      toast.success('Receipt attached');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  const amountCents = parseDollarsToCents(amountStr);
  const includedCount = participants.filter((p) => members[p.id]?.included).length;

  const splitMembers: SplitMember[] = participants.map((p) => {
    const m = members[p.id];
    return {
      participantId: p.id,
      isIncluded: m.included,
      weight: method === 'weighted' ? Number(m.weight) || 0 : undefined,
      exactCents: method === 'exact' ? parseDollarsToCents(m.exact) ?? 0 : undefined,
      percentage: method === 'percentage' ? Number(m.percent) || 0 : undefined,
    };
  });

  const preview =
    amountCents != null ? computeAllocations(amountCents, method, splitMembers) : null;
  const allocationById = new Map(
    preview?.ok ? preview.allocations.map((a) => [a.participantId, a.allocatedCents]) : [],
  );

  const setMember = (id: string, patch: Partial<MemberState>) =>
    setMembers((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const setAllIncluded = (included: boolean) =>
    setMembers((prev) =>
      Object.fromEntries(Object.entries(prev).map(([id, m]) => [id, { ...m, included }])),
    );

  const applyGroup = (memberIds: string[]) =>
    setMembers((prev) =>
      Object.fromEntries(
        Object.entries(prev).map(([id, m]) => [id, { ...m, included: memberIds.includes(id) }]),
      ),
    );

  const canSave =
    Boolean(description.trim()) &&
    amountCents != null &&
    amountCents >= 0 &&
    Boolean(payerId) &&
    preview?.ok === true &&
    !saving;

  async function handleSave() {
    if (amountCents == null) return;
    setSaving(true);
    const input = {
      eventId,
      categoryId: categoryId || null,
      description: description.trim(),
      amountCents,
      transactionType: txType,
      paidByParticipantId: payerId,
      splitMethod: method,
      expenseDate: date || null,
      notes: notes.trim() || null,
      receiptUrl: receiptUrl || null,
      members: participants.map((p) => {
        const m = members[p.id];
        return {
          participantId: p.id,
          isIncluded: m.included,
          weight: method === 'weighted' ? Number(m.weight) || 0 : undefined,
          exactCents: method === 'exact' ? parseDollarsToCents(m.exact) ?? 0 : undefined,
          percentage: method === 'percentage' ? Number(m.percent) || 0 : undefined,
        };
      }),
    };
    const result = await saveExpense(input, existing?.id);
    setSaving(false);
    if (result.ok) {
      toast.success(existing ? 'Expense updated' : 'Expense added');
      onSaved?.();
    } else {
      toast.error(result.error);
    }
  }

  const previewError = amountStr && preview && !preview.ok ? preview.error.message : null;

  return (
    <div className="flex flex-col gap-5">
      {/* Amount — the hero field */}
      <div className="space-y-1.5">
        <Label htmlFor="amount">Amount</Label>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-2xl text-muted-foreground">
            $
          </span>
          <Input
            id="amount"
            inputMode="decimal"
            placeholder="0.00"
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            className="h-16 pl-9 font-display text-3xl tabular"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="description">What was it?</Label>
        <Input
          id="description"
          placeholder="e.g. BBQ meat"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Category</Label>
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger>
              <SelectValue placeholder="None" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="date">Date</Label>
          <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Paid by</Label>
        <Select value={payerId} onValueChange={setPayerId}>
          <SelectTrigger>
            <SelectValue placeholder="Choose who paid" />
          </SelectTrigger>
          <SelectContent>
            {participants.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.display_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {txType === 'refund' && (
        <p className="rounded-xl bg-accent/10 px-3 py-2 text-sm text-accent-foreground">
          Refund mode: this credits money back to the group instead of charging it.
        </p>
      )}
      <Segmented
        options={[
          { value: 'expense', label: 'Expense' },
          { value: 'refund', label: 'Refund' },
        ]}
        value={txType}
        onChange={(v) => setTxType(v)}
        ariaLabel="Transaction type"
        size="sm"
      />

      {/* Participant selection */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Split between {includedCount ? `(${includedCount})` : ''}</Label>
          <div className="flex gap-2 text-xs">
            <button type="button" className="font-medium text-primary" onClick={() => setAllIncluded(true)}>
              Select all
            </button>
            <span className="text-border">·</span>
            <button
              type="button"
              className="font-medium text-muted-foreground"
              onClick={() => setAllIncluded(false)}
            >
              Clear
            </button>
          </div>
        </div>

        {groups.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => applyGroup(g.memberIds)}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium"
              >
                <Users className="h-3 w-3" /> {g.name}
              </button>
            ))}
          </div>
        )}

        <Segmented options={METHOD_OPTIONS} value={method} onChange={(v) => setMethod(v)} size="sm" ariaLabel="Split method" />

        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
          {participants.map((p) => {
            const m = members[p.id];
            const alloc = allocationById.get(p.id);
            return (
              <li
                key={p.id}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5',
                  !m.included && 'opacity-55',
                )}
              >
                <Switch
                  checked={m.included}
                  onCheckedChange={(v) => setMember(p.id, { included: v })}
                  aria-label={`Include ${p.display_name}`}
                />
                <ParticipantAvatar name={p.display_name} colorKey={p.id} className="h-8 w-8" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.display_name}</span>

                {m.included && method === 'weighted' && (
                  <Input
                    inputMode="decimal"
                    value={m.weight}
                    onChange={(e) => setMember(p.id, { weight: e.target.value })}
                    className="h-9 w-16 px-2 text-center text-sm"
                    aria-label={`${p.display_name} weight`}
                  />
                )}
                {m.included && method === 'exact' && (
                  <div className="relative w-24">
                    <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                      $
                    </span>
                    <Input
                      inputMode="decimal"
                      value={m.exact}
                      onChange={(e) => setMember(p.id, { exact: e.target.value })}
                      className="h-9 pl-5 pr-2 text-right text-sm tabular"
                      aria-label={`${p.display_name} exact amount`}
                    />
                  </div>
                )}
                {m.included && method === 'percentage' && (
                  <div className="relative w-20">
                    <Input
                      inputMode="decimal"
                      value={m.percent}
                      onChange={(e) => setMember(p.id, { percent: e.target.value })}
                      className="h-9 pr-6 text-right text-sm tabular"
                      aria-label={`${p.display_name} percentage`}
                    />
                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                      %
                    </span>
                  </div>
                )}

                <span
                  className={cn(
                    'w-16 shrink-0 text-right text-sm tabular',
                    m.included ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {alloc != null ? formatCents(alloc) : m.included ? '—' : ''}
                </span>
              </li>
            );
          })}
        </ul>

        {/* Live validation summary */}
        {previewError ? (
          <p className="flex items-start gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
            <CircleSlash className="mt-0.5 h-4 w-4 shrink-0" />
            {previewError}
          </p>
        ) : preview?.ok && amountCents != null ? (
          <p className="flex items-center gap-2 rounded-xl bg-receive/10 px-3 py-2 text-sm text-receive">
            <Check className="h-4 w-4 shrink-0" />
            Splits add up to <Money cents={amountCents} className="font-medium" /> across {includedCount}{' '}
            {includedCount === 1 ? 'person' : 'people'}.
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="notes">Notes (optional)</Label>
        <Input id="notes" placeholder="Anything worth remembering" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      {/* Receipt */}
      <div className="space-y-1.5">
        <Label>Receipt (optional)</Label>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleReceiptFile(e.target.files?.[0])}
        />
        {receiptUrl ? (
          <div className="flex items-center gap-3 rounded-xl border border-border p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={receiptUrl} alt="Receipt" className="h-16 w-16 rounded-lg object-cover" />
            <span className="flex-1 text-sm text-muted-foreground">Receipt attached</span>
            <button
              type="button"
              onClick={() => setReceiptUrl(null)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
              aria-label="Remove receipt"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Uploading…
              </>
            ) : (
              <>
                <Paperclip className="h-4 w-4" /> Attach a photo
              </>
            )}
          </Button>
        )}
      </div>

      <Button size="lg" className="w-full" disabled={!canSave} onClick={handleSave}>
        {saving ? 'Saving…' : existing ? 'Save changes' : 'Add expense'}
      </Button>
    </div>
  );
}
