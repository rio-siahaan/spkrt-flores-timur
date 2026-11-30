import { formatKodeLengkap } from '../lib/master/code';
import { cn } from '../lib/utils';

export function KodeLengkap({
  full,
  className,
  label = true,
}: {
  full: string;
  className?: string;
  label?: boolean;
}) {
  return (
    <span className={cn('mono text-sm font-semibold', className)}>
      {label ? formatKodeLengkap(full) : full}
    </span>
  );
}
