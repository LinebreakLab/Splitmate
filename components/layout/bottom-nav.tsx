'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Receipt, Scale, Users, ShoppingCart } from 'lucide-react';
import { cn } from '@/lib/utils';

export function BottomNav({ eventId }: { eventId: string }) {
  const pathname = usePathname();
  const base = `/events/${eventId}`;
  const items = [
    { href: base, label: 'Home', icon: Home, exact: true },
    { href: `${base}/expenses`, label: 'Expenses', icon: Receipt },
    { href: `${base}/balances`, label: 'Balances', icon: Scale },
    { href: `${base}/shopping`, label: 'Shopping', icon: ShoppingCart },
    { href: `${base}/participants`, label: 'People', icon: Users },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur">
      <div className="mx-auto flex max-w-md items-stretch justify-around px-2 pb-[env(safe-area-inset-bottom)]">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors',
                active ? 'text-primary' : 'text-muted-foreground',
              )}
            >
              <Icon className={cn('h-5 w-5', active && 'stroke-[2.5]')} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
