import { cn } from '@/utils/cn';

/**
 * Ranked horizontal bars on one baseline, one hue (compare parts, read exact values): a name,
 * a bar and the figure per row. Rows keep the order given (rank them, or keep a natural order
 * like pipeline stages). rows: [{ key, label, value, display?, hint?, dot? }]
 */
export default function BarList({ rows = [], color = '#4067b1', format = (v) => String(v), empty = 'Nothing yet', className, 'aria-label': ariaLabel }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  if (!rows.length || !max) return <p className={cn('py-4 text-[13px] text-muted', className)}>{empty}</p>;
  return (
    <ul className={cn('space-y-2.5', className)} aria-label={ariaLabel}>
      {rows.map((r) => (
        <li key={r.key} className="group" title={r.hint ? `${r.label}: ${r.display ?? format(r.value)} · ${r.hint}` : undefined}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[12.5px]">
            <span className="flex min-w-0 items-center gap-1.5 text-navy-800">
              {r.dot && <span className={cn('size-1.5 shrink-0 rounded-full', r.dot)} aria-hidden />}
              <span className="truncate">{r.label}</span>
              {r.hint && <span className="hidden truncate text-subtle sm:inline">· {r.hint}</span>}
            </span>
            <span className="shrink-0 font-semibold text-ink tabular-nums">{r.display ?? format(r.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-mist-100">
            <div
              className="h-full rounded-full transition-[width] duration-500 group-hover:opacity-85"
              style={{ width: `${r.value ? Math.max(2, (r.value / max) * 100) : 0}%`, background: color }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
