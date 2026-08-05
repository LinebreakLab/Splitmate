import { formatCents, type FormatOptions } from '@/lib/money';
import { cn } from '@/lib/utils';

export function Money({
  cents,
  className,
  ...opts
}: { cents: number; className?: string } & FormatOptions) {
  return <span className={cn('tabular', className)}>{formatCents(cents, opts)}</span>;
}

/** Net-balance amount, coloured and labelled by direction. */
export function BalanceAmount({
  cents,
  className,
  showLabel = false,
}: {
  cents: number;
  className?: string;
  showLabel?: boolean;
}) {
  const settled = cents === 0;
  const color = settled ? 'text-muted-foreground' : cents > 0 ? 'text-receive' : 'text-owe';
  const label = settled ? 'settled' : cents > 0 ? 'gets back' : 'owes';
  return (
    <span className={cn('inline-flex items-baseline gap-1.5', className)}>
      <span className={cn('tabular font-semibold', color)}>{formatCents(Math.abs(cents))}</span>
      {showLabel && <span className="text-xs text-muted-foreground">{label}</span>}
    </span>
  );
}
