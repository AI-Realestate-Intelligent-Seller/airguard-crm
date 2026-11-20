import { cn } from '@/utils/cn';
import Skeleton from './Skeleton';

const accents = {
  navy: 'bg-navy-900 text-white',
  accent: 'bg-aqua-500 text-navy-950',
  mist: 'bg-mist-200 text-navy-800',
  emerald: 'bg-emerald-100 text-emerald-800',
};

/** KPI tile. Pass onClick + active to use it as a filter. */
export default function StatCard({ label, value, icon: Icon, hint, accent = 'mist', loading, onClick, active }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={onClick ? !!active : undefined}
      className={cn(
        'group relative flex w-full items-start justify-between gap-3 overflow-hidden rounded-2xl border bg-surface p-4 text-left shadow-card transition-all duration-200',
        onClick && 'cursor-pointer hover:-translate-y-0.5 hover:shadow-pop',
        active ? 'border-navy-900 ring-1 ring-navy-900' : 'border-line'
      )}
    >
      <div className="min-w-0">
        <p className="text-[12.5px] font-medium text-muted">{label}</p>
        {loading ? <Skeleton className="mt-2 h-7 w-16" /> : <p className="mt-1 font-display text-[26px] leading-tight font-semibold tabular text-ink">{value}</p>}
        {hint && <p className="mt-1 truncate text-xs text-subtle">{hint}</p>}
      </div>
      {Icon && (
        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105', accents[accent])}>
          <Icon className="size-5" />
        </span>
      )}
      {active && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-brand-500" />}
    </Tag>
  );
}
