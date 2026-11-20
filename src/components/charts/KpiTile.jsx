import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { Skeleton } from '@/components/ui';
import { cn } from '@/utils/cn';

/** Tiny trend line for a KPI tile (no axes: the tile's figure is the reading). */
export function Sparkline({ values = [], color = '#4067b1' }) {
  if (values.length < 2) return null;
  const W = 120;
  const H = 32;
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * W).toFixed(1)},${(H - 2 - (v / max) * (H - 4)).toFixed(1)}`);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-8 w-24 shrink-0" aria-hidden preserveAspectRatio="none">
      <polyline points={`0,${H} ${pts.join(' ')} ${W},${H}`} fill={color} opacity="0.1" stroke="none" />
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * Headline number + change against the previous period (icon + text, never color alone) +
 * sparkline. kpi: { current, previous, change }. `inverse` = lower is better.
 */
export default function KpiTile({ label, kpi, format = (v) => String(v), trend, color, periodLabel, loading, inverse = false }) {
  if (loading || !kpi) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="mt-3 h-7 w-28" />
        <Skeleton className="mt-3 h-3 w-36" />
      </div>
    );
  }
  const { change } = kpi;
  const up = change > 0;
  const good = change === null || change === 0 ? null : inverse ? !up : up;
  const Icon = change === null || change === 0 ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-4 shadow-card" aria-label={label}>
      <p className="text-[12.5px] font-medium text-navy-600">{label}</p>
      <div className="mt-1.5 flex items-end justify-between gap-2">
        <p className="font-display text-[26px] leading-none font-semibold tracking-tight text-ink tabular-nums">{format(kpi.current)}</p>
        <Sparkline values={trend} color={color} />
      </div>
      <p className="mt-2.5 flex flex-wrap items-center gap-1 text-[12px] text-muted">
        <span
          className={cn(
            'inline-flex items-center gap-0.5 rounded-full px-1.5 py-px font-semibold tabular-nums',
            good === true && 'bg-emerald-50 text-emerald-800',
            good === false && 'bg-danger-50 text-danger-800',
            good === null && 'bg-mist-100 text-navy-600'
          )}
        >
          <Icon className="size-3.5" aria-hidden />
          {change === null ? 'New' : `${Math.abs(change)}%`}
          <span className="sr-only">{change === null ? '' : up ? ' up' : ' down'}</span>
        </span>
        <span>
          vs {periodLabel} · was {format(kpi.previous)}
        </span>
      </p>
    </div>
  );
}
