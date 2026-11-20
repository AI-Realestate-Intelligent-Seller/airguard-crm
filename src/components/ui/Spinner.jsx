import { cn } from '@/utils/cn';

export default function Spinner({ className, label = 'Loading' }) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cn('inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent', className)}
    />
  );
}

export function FullPageLoader() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-navy-700">
      <span className="relative flex size-10 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-brand-300 opacity-40" />
        <span className="size-3 rounded-full bg-brand-500" />
      </span>
      <span className="text-xs font-medium tracking-wide text-muted">Loading workspace…</span>
    </div>
  );
}
