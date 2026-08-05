'use client';

import { useMemo, useState } from 'react';
import { Receipt, Search } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ExpenseItem } from './expense-item';
import { ExpenseActions } from './expense-actions';
import { EmptyState } from '@/components/shared/empty-state';
import type { ExpenseWithSplits } from '@/lib/data/event';
import type {
  ExpenseFormExisting,
  ExpenseFormGroup,
  ExpenseFormParticipant,
} from './expense-form';

function toExisting(e: ExpenseWithSplits): ExpenseFormExisting {
  return {
    id: e.id,
    description: e.description,
    amount_cents: e.amount_cents,
    transaction_type: e.transaction_type,
    category_id: e.category_id,
    paid_by_participant_id: e.paid_by_participant_id,
    split_method: e.split_method,
    expense_date: e.expense_date,
    notes: e.notes,
    receipt_url: e.receipt_url,
    splits: e.splits.map((s) => ({
      participant_id: s.participant_id,
      is_included: s.is_included,
      weight: s.weight,
      exact_cents: s.exact_cents,
      percentage: s.percentage,
    })),
  };
}

export function ExpenseList({
  eventId,
  expenses,
  participantNames,
  activeParticipants,
  categories,
  groups,
  canEdit,
}: {
  eventId: string;
  expenses: ExpenseWithSplits[];
  participantNames: { id: string; name: string }[];
  activeParticipants: ExpenseFormParticipant[];
  categories: { id: string; name: string }[];
  groups: ExpenseFormGroup[];
  canEdit: boolean;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [payer, setPayer] = useState('all');

  const nameById = useMemo(
    () => new Map(participantNames.map((p) => [p.id, p.name])),
    [participantNames],
  );
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  // For editing, show active participants plus anyone already on the expense
  // (e.g. someone since deactivated) so re-saving never silently drops their
  // share and unbalances the split.
  const activeIds = useMemo(() => new Set(activeParticipants.map((p) => p.id)), [activeParticipants]);
  function editableParticipantsFor(expense: ExpenseWithSplits): ExpenseFormParticipant[] {
    const extraIds = new Set<string>();
    for (const s of expense.splits) if (!activeIds.has(s.participant_id)) extraIds.add(s.participant_id);
    if (!activeIds.has(expense.paid_by_participant_id)) extraIds.add(expense.paid_by_participant_id);
    const extras = [...extraIds].map((id) => ({
      id,
      display_name: nameById.get(id) ?? 'Former participant',
    }));
    return [...activeParticipants, ...extras];
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return expenses.filter((e) => {
      if (q && !e.description.toLowerCase().includes(q)) return false;
      if (category === 'none' && e.category_id) return false;
      if (category !== 'all' && category !== 'none' && e.category_id !== category) return false;
      if (payer !== 'all' && e.paid_by_participant_id !== payer) return false;
      return true;
    });
  }, [expenses, query, category, payer]);

  if (expenses.length === 0) {
    return (
      <div className="pt-6">
        <EmptyState
          icon={Receipt}
          title="No expenses yet"
          description={canEdit ? 'Tap “Add expense” to log the first one.' : 'Expenses will appear here once added.'}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3 pt-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search expenses"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="h-10 text-sm">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            <SelectItem value="none">Uncategorised</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={payer} onValueChange={setPayer}>
          <SelectTrigger className="h-10 text-sm">
            <SelectValue placeholder="Paid by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Anyone paid</SelectItem>
            {participantNames.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <p className="px-1 py-8 text-center text-sm text-muted-foreground">
          No expenses match your filters.
        </p>
      ) : (
        <Card>
          <CardContent className="divide-y divide-border py-1">
            {filtered.map((expense) => (
              <ExpenseItem
                key={expense.id}
                expense={expense}
                payerName={nameById.get(expense.paid_by_participant_id) ?? 'Someone'}
                categoryName={expense.category_id ? categoryById.get(expense.category_id) : null}
                action={
                  canEdit ? (
                    <ExpenseActions
                      eventId={eventId}
                      existing={toExisting(expense)}
                      description={expense.description}
                      participants={editableParticipantsFor(expense)}
                      categories={categories}
                      groups={groups}
                    />
                  ) : null
                }
              />
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
