'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Check,
  MoreVertical,
  Pencil,
  Plus,
  Receipt,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { ParticipantAvatar } from '@/components/shared/participant-avatar';
import { Money } from '@/components/shared/money';
import { EmptyState } from '@/components/shared/empty-state';
import { cn } from '@/lib/utils';
import { parseDollarsToCents, centsToInputString } from '@/lib/money';
import {
  addShoppingItem,
  toggleShoppingItem,
  updateShoppingItem,
  deleteShoppingItem,
  convertItemToExpense,
} from '@/lib/actions/shopping';

export interface ShoppingItemData {
  id: string;
  name: string;
  is_purchased: boolean;
  shopping_category_id: string | null;
  estimated_cents: number | null;
  actual_cents: number | null;
  responsible_participant_id: string | null;
  converted_expense_id: string | null;
}

interface NamedOption {
  id: string;
  name: string;
}

export function ShoppingList({
  eventId,
  categories,
  items,
  participants,
  expenseCategories,
  canEdit,
}: {
  eventId: string;
  categories: NamedOption[];
  items: ShoppingItemData[];
  participants: NamedOption[];
  expenseCategories: NamedOption[];
  canEdit: boolean;
}) {
  const [addOpen, setAddOpen] = useState(false);

  const nameById = useMemo(() => new Map(participants.map((p) => [p.id, p.name])), [participants]);
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const purchased = items.filter((i) => i.is_purchased).length;
  const estimatedTotal = items.reduce((s, i) => s + (i.estimated_cents ?? 0), 0);

  // Group by category, preserving category order, uncategorised last.
  const groups: { key: string; label: string; items: ShoppingItemData[] }[] = [];
  for (const c of categories) {
    const inCat = items.filter((i) => i.shopping_category_id === c.id);
    if (inCat.length) groups.push({ key: c.id, label: c.name, items: inCat });
  }
  const uncategorised = items.filter((i) => !i.shopping_category_id);
  if (uncategorised.length) groups.push({ key: 'none', label: 'Other', items: uncategorised });

  return (
    <div className="space-y-4 pt-2">
      <div className="flex items-center justify-between px-1">
        <h1 className="font-display text-2xl font-bold">Shopping</h1>
        {canEdit && (
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Add
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="Nothing on the list"
          description={canEdit ? 'Add what you need to buy, then tick things off and turn them into expenses.' : 'Items will show up here once added.'}
        />
      ) : (
        <>
          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-sm text-muted-foreground">Progress</p>
                <p className="font-display text-2xl font-bold tabular">
                  {purchased}/{items.length} bought
                </p>
              </div>
              {estimatedTotal > 0 && (
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Estimated</p>
                  <p className="font-display text-xl font-semibold">
                    <Money cents={estimatedTotal} />
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="space-y-4">
            {groups.map((g) => (
              <div key={g.key} className="space-y-2">
                <p className="px-1 text-sm font-medium text-muted-foreground">{g.label}</p>
                <Card>
                  <CardContent className="divide-y divide-border py-1">
                    {g.items.map((item) => (
                      <ShoppingRow
                        key={item.id}
                        eventId={eventId}
                        item={item}
                        categories={categories}
                        expenseCategories={expenseCategories}
                        participants={participants}
                        responsibleName={
                          item.responsible_participant_id
                            ? nameById.get(item.responsible_participant_id)
                            : undefined
                        }
                        canEdit={canEdit}
                      />
                    ))}
                  </CardContent>
                </Card>
              </div>
            ))}
          </div>
        </>
      )}

      {canEdit && (
        <AddItemDialog
          eventId={eventId}
          open={addOpen}
          onOpenChange={setAddOpen}
          categories={categories}
          participants={participants}
        />
      )}
    </div>
  );
}

function ShoppingRow({
  eventId,
  item,
  categories,
  expenseCategories,
  participants,
  responsibleName,
  canEdit,
}: {
  eventId: string;
  item: ShoppingItemData;
  categories: NamedOption[];
  expenseCategories: NamedOption[];
  participants: NamedOption[];
  responsibleName?: string;
  canEdit: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const converted = Boolean(item.converted_expense_id);

  async function toggle() {
    if (!canEdit) return;
    setBusy(true);
    const res = await toggleShoppingItem(eventId, item.id, !item.is_purchased);
    setBusy(false);
    if (!res.ok) toast.error(res.error);
  }

  async function remove() {
    setBusy(true);
    const res = await deleteShoppingItem(eventId, item.id);
    setBusy(false);
    if (res.ok) {
      toast.success('Removed');
      setRemoveOpen(false);
    } else toast.error(res.error);
  }

  return (
    <div className="flex items-center gap-3 py-3">
      <button
        onClick={toggle}
        disabled={busy || !canEdit}
        aria-label={item.is_purchased ? 'Mark as not bought' : 'Mark as bought'}
        className={cn(
          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
          item.is_purchased ? 'border-receive bg-receive text-white' : 'border-border',
          !canEdit && 'opacity-60',
        )}
      >
        {item.is_purchased && <Check className="h-3.5 w-3.5" />}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className={cn('truncate font-medium', item.is_purchased && 'text-muted-foreground line-through')}>
            {item.name}
          </p>
          {converted && (
            <Badge variant="primary" className="shrink-0">
              <Receipt className="h-3 w-3" /> In expenses
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {item.actual_cents != null ? (
            <span>
              Cost <Money cents={item.actual_cents} />
            </span>
          ) : item.estimated_cents != null ? (
            <span>
              Est. <Money cents={item.estimated_cents} />
            </span>
          ) : null}
          {responsibleName && <span>· {responsibleName}</span>}
        </div>
      </div>

      {responsibleName && (
        <ParticipantAvatar
          name={responsibleName}
          colorKey={item.responsible_participant_id ?? responsibleName}
          className="h-7 w-7"
        />
      )}

      {canEdit && (
        <button
          onClick={() => setMenuOpen(true)}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
          aria-label={`Options for ${item.name}`}
        >
          <MoreVertical className="h-4 w-4" />
        </button>
      )}

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent hideClose className="max-w-xs gap-2 p-3">
          <DialogHeader className="px-2 pb-1 pt-2">
            <DialogTitle className="truncate text-base">{item.name}</DialogTitle>
          </DialogHeader>
          {!converted && (
            <button
              onClick={() => {
                setMenuOpen(false);
                setConvertOpen(true);
              }}
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-muted"
            >
              <Receipt className="h-4 w-4" /> Add as expense
            </button>
          )}
          <button
            onClick={() => {
              setMenuOpen(false);
              setEditOpen(true);
            }}
            className="flex items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-muted"
          >
            <Pencil className="h-4 w-4" /> Edit
          </button>
          <button
            onClick={() => {
              setMenuOpen(false);
              setRemoveOpen(true);
            }}
            className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        </DialogContent>
      </Dialog>

      <EditItemDialog
        eventId={eventId}
        item={item}
        open={editOpen}
        onOpenChange={setEditOpen}
        categories={categories}
        participants={participants}
      />

      <ConvertDialog
        eventId={eventId}
        item={item}
        open={convertOpen}
        onOpenChange={setConvertOpen}
        participants={participants}
        expenseCategories={expenseCategories}
      />

      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title={`Delete ${item.name}?`}
        description="This removes it from the shopping list."
        confirmLabel="Delete"
        destructive
        pending={busy}
        onConfirm={remove}
      />
    </div>
  );
}

function AddItemDialog({
  eventId,
  open,
  onOpenChange,
  categories,
  participants,
}: {
  eventId: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  categories: NamedOption[];
  participants: NamedOption[];
}) {
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('none');
  const [estimate, setEstimate] = useState('');
  const [responsible, setResponsible] = useState('none');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!name.trim()) return toast.error('Enter an item name.');
    setBusy(true);
    const res = await addShoppingItem({
      eventId,
      name: name.trim(),
      categoryId: categoryId === 'none' ? null : categoryId,
      estimatedCents: estimate ? parseDollarsToCents(estimate) : null,
      responsibleParticipantId: responsible === 'none' ? null : responsible,
    });
    setBusy(false);
    if (res.ok) {
      toast.success('Added');
      setName('');
      setEstimate('');
      setCategoryId('none');
      setResponsible('none');
      onOpenChange(false);
    } else toast.error(res.error);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add to list</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="item-name">Item</Label>
            <Input id="item-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Charcoal" autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-est">Est. cost</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                <Input id="item-est" inputMode="decimal" value={estimate} onChange={(e) => setEstimate(e.target.value)} placeholder="0.00" className="pl-7 tabular" />
              </div>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Who&apos;s buying? (optional)</Label>
            <Select value={responsible} onValueChange={setResponsible}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {participants.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button onClick={submit} disabled={busy}>
          {busy ? 'Adding…' : 'Add item'}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function EditItemDialog({
  eventId,
  item,
  open,
  onOpenChange,
  categories,
  participants,
}: {
  eventId: string;
  item: ShoppingItemData;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  categories: NamedOption[];
  participants: NamedOption[];
}) {
  const [name, setName] = useState(item.name);
  const [categoryId, setCategoryId] = useState(item.shopping_category_id ?? 'none');
  const [estimate, setEstimate] = useState(
    item.estimated_cents != null ? centsToInputString(item.estimated_cents) : '',
  );
  const [responsible, setResponsible] = useState(item.responsible_participant_id ?? 'none');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!name.trim()) return toast.error('Enter an item name.');
    setBusy(true);
    const res = await updateShoppingItem(eventId, item.id, {
      name: name.trim(),
      shopping_category_id: categoryId === 'none' ? null : categoryId,
      estimated_cents: estimate ? parseDollarsToCents(estimate) : null,
      responsible_participant_id: responsible === 'none' ? null : responsible,
    });
    setBusy(false);
    if (res.ok) {
      toast.success('Updated');
      onOpenChange(false);
    } else toast.error(res.error);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit item</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor={`edit-name-${item.id}`}>Item</Label>
            <Input id={`edit-name-${item.id}`} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`edit-est-${item.id}`}>Est. cost</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                <Input id={`edit-est-${item.id}`} inputMode="decimal" value={estimate} onChange={(e) => setEstimate(e.target.value)} className="pl-7 tabular" />
              </div>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Who&apos;s buying?</Label>
            <Select value={responsible} onValueChange={setResponsible}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {participants.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button onClick={submit} disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function ConvertDialog({
  eventId,
  item,
  open,
  onOpenChange,
  participants,
  expenseCategories,
}: {
  eventId: string;
  item: ShoppingItemData;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  participants: NamedOption[];
  expenseCategories: NamedOption[];
}) {
  const [payer, setPayer] = useState(item.responsible_participant_id ?? participants[0]?.id ?? '');
  const [amount, setAmount] = useState(
    item.actual_cents != null
      ? centsToInputString(item.actual_cents)
      : item.estimated_cents != null
        ? centsToInputString(item.estimated_cents)
        : '',
  );
  const [categoryId, setCategoryId] = useState('none');
  const [busy, setBusy] = useState(false);

  async function submit() {
    const cents = parseDollarsToCents(amount);
    if (cents == null || cents <= 0) return toast.error('Enter what it cost.');
    if (!payer) return toast.error('Choose who paid.');
    setBusy(true);
    const res = await convertItemToExpense({
      eventId,
      itemId: item.id,
      paidByParticipantId: payer,
      amountCents: cents,
      categoryId: categoryId === 'none' ? null : categoryId,
    });
    setBusy(false);
    if (res.ok) {
      toast.success('Added to expenses, split equally');
      onOpenChange(false);
    } else toast.error(res.error);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add “{item.name}” as an expense</DialogTitle>
          <DialogDescription>
            It&apos;ll be split equally across everyone active. You can fine-tune the split afterwards on the expense.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="convert-amount">Amount paid</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
              <Input id="convert-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className="pl-8 tabular" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Paid by</Label>
            <Select value={payer} onValueChange={setPayer}>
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
          {expenseCategories.length > 0 && (
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {expenseCategories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <Button onClick={submit} disabled={busy}>
          {busy ? 'Adding…' : 'Add expense'}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
