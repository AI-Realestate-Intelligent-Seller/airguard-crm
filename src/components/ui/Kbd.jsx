import { cn } from '@/utils/cn';

export default function Kbd({ children, className }) {
  return (
    <kbd className={cn('inline-flex h-5 min-w-5 items-center justify-center rounded border border-line-strong bg-white px-1 font-sans text-[11px] font-medium text-navy-600 shadow-[0_1px_0_var(--color-line-strong)]', className)}>
      {children}
    </kbd>
  );
}
