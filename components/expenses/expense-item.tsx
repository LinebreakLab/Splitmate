import { Paperclip, RotateCcw } from 'lucide-react';
import { ParticipantAvatar } from '@/components/shared/participant-avatar';
import { Money } from '@/components/shared/money';
import { Badge } from '@/components/ui/badge';
import { formatShortDate } from '@/lib/format-date';
import { cn } from '@/lib/utils';
import type { ExpenseWithSplits } from '@/lib/data/event';

export function ExpenseItem({
  expense,
  payerName,
  categoryName,
  action,
}: {
  expense: ExpenseWithSplits;
  payerName: string;
  categoryName?: string | null;
  action?: React.ReactNode;
}) {
  const includedCount = expense.splits.filter((s) => s.is_included).length;
  const isRefund = expense.transaction_type === 'refund';

  return (
    <div className="flex items-center gap-3 py-3">
      <ParticipantAvatar name={payerName} colorKey={expense.paid_by_participant_id} className="h-10 w-10" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate font-medium">{expense.description}</p>
          {expense.receipt_url && (
            <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Has receipt" />
          )}
          {isRefund && (
            <Badge variant="accent" className="shrink-0">
              <RotateCcw className="h-3 w-3" /> Refund
            </Badge>
          )}
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {payerName} paid · {includedCount} {includedCount === 1 ? 'person' : 'people'}
          {categoryName ? ` · ${categoryName}` : ''}
          {expense.expense_date ? ` · ${formatShortDate(expense.expense_date)}` : ''}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Money
          cents={expense.amount_cents}
          className={cn('font-display text-base font-semibold', isRefund && 'text-accent-foreground')}
        />
        {action}
      </div>
    </div>
  );
}
