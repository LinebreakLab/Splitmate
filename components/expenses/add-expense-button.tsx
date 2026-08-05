'use client';
import { Plus } from 'lucide-react';
import { ExpenseDrawer } from './expense-drawer';
import type { ExpenseFormParticipant, ExpenseFormGroup } from './expense-form';

/** Sticky floating "Add expense" button that opens the expense drawer. */
export function AddExpenseButton(props: {
  eventId: string;
  participants: ExpenseFormParticipant[];
  categories: { id: string; name: string }[];
  groups?: ExpenseFormGroup[];
  defaultPayerId?: string | null;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-40">
      <div className="mx-auto flex max-w-md justify-center px-4">
        <ExpenseDrawer
          {...props}
          trigger={
            <button
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 font-medium text-primary-foreground shadow-lg shadow-primary/25 transition-transform active:scale-95"
              aria-label="Add expense"
            >
              <Plus className="h-5 w-5" /> Add expense
            </button>
          }
        />
      </div>
    </div>
  );
}
