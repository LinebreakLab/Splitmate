'use client';
import { useState } from 'react';
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import {
  ExpenseForm,
  type ExpenseFormParticipant,
  type ExpenseFormGroup,
  type ExpenseFormExisting,
} from './expense-form';

export function ExpenseDrawer({
  trigger,
  open,
  onOpenChange,
  eventId,
  participants,
  categories,
  groups,
  defaultPayerId,
  existing,
}: {
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  eventId: string;
  participants: ExpenseFormParticipant[];
  categories: { id: string; name: string }[];
  groups?: ExpenseFormGroup[];
  defaultPayerId?: string | null;
  existing?: ExpenseFormExisting;
}) {
  const [internal, setInternal] = useState(false);
  const isOpen = open ?? internal;
  const setOpen = onOpenChange ?? setInternal;

  return (
    <Drawer open={isOpen} onOpenChange={setOpen}>
      {trigger && <DrawerTrigger asChild>{trigger}</DrawerTrigger>}
      <DrawerContent>
        <div className="mx-auto w-full max-w-md flex-1 overflow-y-auto px-4 pb-8 pt-3">
          <DrawerTitle className="px-1 pb-4">
            {existing ? 'Edit expense' : 'New expense'}
          </DrawerTitle>
          <ExpenseForm
            eventId={eventId}
            participants={participants}
            categories={categories}
            groups={groups}
            defaultPayerId={defaultPayerId}
            existing={existing}
            onSaved={() => setOpen(false)}
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
