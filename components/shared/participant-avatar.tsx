import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

const PALETTE = [
  'bg-[hsl(174_55%_88%)] text-[hsl(174_60%_22%)]',
  'bg-[hsl(32_85%_88%)] text-[hsl(28_70%_30%)]',
  'bg-[hsl(8_75%_90%)] text-[hsl(8_60%_38%)]',
  'bg-[hsl(152_45%_88%)] text-[hsl(152_50%_26%)]',
  'bg-[hsl(220_50%_90%)] text-[hsl(220_45%_35%)]',
  'bg-[hsl(280_40%_90%)] text-[hsl(280_35%_38%)]',
];

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function colorFor(key: string) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) & 0xffff;
  return PALETTE[hash % PALETTE.length];
}

export function ParticipantAvatar({
  name,
  colorKey,
  className,
  inactive = false,
}: {
  name: string;
  colorKey?: string;
  className?: string;
  inactive?: boolean;
}) {
  return (
    <Avatar className={cn(className, inactive && 'opacity-50 grayscale')}>
      <AvatarFallback className={colorFor(colorKey ?? name)}>{initials(name)}</AvatarFallback>
    </Avatar>
  );
}
