'use client';

import { useState } from 'react';
import { MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ExpenseDrawer } from './expense-drawer';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { deleteExpense } from '@/lib/actions/expenses';
import type {
  ExpenseFormExisting,
  ExpenseFormGroup,
  ExpenseFormParticipant,
} from './expense-form';

export function ExpenseActions({
  eventId,
  existing,
  description,
  participants,
  categories,
  groups,
}: {
  eventId: string;
  existing: ExpenseFormExisting;
  description: string;
  participants: ExpenseFormParticipant[];
  categories: { id: string; name: string }[];
  groups?: ExpenseFormGroup[];
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    const res = await deleteExpense(eventId, existing.id);
    setDeleting(false);
    if (res.ok) {
      toast.success('Expense deleted');
      setConfirmOpen(false);
    } else {
      toast.error(res.error ?? 'Could not delete');
    }
  }

  return (
    <>
      <button
        onClick={() => setMenuOpen(true)}
        className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
        aria-label="Expense options"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent hideClose className="max-w-xs gap-2 p-3">
          <DialogHeader className="px-2 pb-1 pt-2">
            <DialogTitle className="truncate text-base">{description}</DialogTitle>
          </DialogHeader>
          <button
            onClick={() => {
              setMenuOpen(false);
              setEditOpen(true);
            }}
            className="flex items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-muted"
          >
            <Pencil className="h-4 w-4" /> Edit expense
          </button>
          <button
            onClick={() => {
              setMenuOpen(false);
              setConfirmOpen(true);
            }}
            className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="h-4 w-4" /> Delete expense
          </button>
        </DialogContent>
      </Dialog>

      <ExpenseDrawer
        open={editOpen}
        onOpenChange={setEditOpen}
        eventId={eventId}
        participants={participants}
        categories={categories}
        groups={groups}
        existing={existing}
      />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete this expense?"
        description="This removes it from everyone's balances. This can't be undone."
        confirmLabel="Delete"
        destructive
        pending={deleting}
        onConfirm={handleDelete}
      />
    </>
  );
}
