import { useMemo, useRef, useState } from 'react';
import { cn } from '@/utils/cn';

/**
 * Values over time on ONE y-axis: a single series draws as an area, several as lines.
 * Hover shows a crosshair + tooltip with every series at that point; ≥ 2 series get a legend
 * and a label at the end of each line, so identity is never color alone. `showTable` swaps
 * the plot for the same numbers as a table.
 *
 * data: [{ date: 'YYYY-MM-DD', [key]: number }] · series: [{ key, label, color }]
 * format(value) → text for values; unit: 'day' | 'week' (x labels and tooltip dates)
 */
export const CHART_INK = { grid: '#e1e6ef', axis: '#7586a6', surface: '#ffffff' };

const W = 720;
const H = 230;
const PAD = { left: 52, right: 16, top: 12, bottom: 24 };

const niceMax = (v) => {
  if (v <= 4) return Math.max(1, Math.ceil(v));
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
};

export const formatDay = (iso, unit = 'day', long = false) => {
  const d = new Date(`${iso}T00:00:00`);
  if (unit === 'week') return `${long ? 'Week of ' : ''}${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  return d.toLocaleDateString(undefined, long ? { weekday: 'short', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric' });
};

export default function TrendChart({ data = [], series, format = (v) => String(v), unit = 'day', showTable = false, ariaLabel, height = H }) {
  const [hover, setHover] = useState(null);
  const svgRef = useRef(null);
  const n = data.length;
  const multi = series.length > 1;
  const padRight = multi ? 92 : PAD.right; // room for end-of-line labels

  const geo = useMemo(() => {
    const innerW = W - PAD.left - padRight;
    const innerH = height - PAD.top - PAD.bottom;
    const max = niceMax(Math.max(1, ...data.flatMap((d) => series.map((s) => d[s.key] || 0))));
    const x = (i) => PAD.left + (n <= 1 ? innerW / 2 : (i * innerW) / (n - 1));
    const y = (v) => PAD.top + innerH - (v / max) * innerH;
    return { innerW, innerH, max, x, y };
  }, [data, series, n, padRight, height]);

  if (!n) return null;

  if (showTable) {
    return (
      <div className="max-h-72 overflow-auto rounded-lg ring-1 ring-line">
        <table className="w-full text-left text-[12.5px]">
          <thead className="sticky top-0 bg-surface-muted">
            <tr>
              <th className="px-3 py-2 font-semibold text-navy-600">{unit === 'week' ? 'Week of' : 'Day'}</th>
              {series.map((s) => (
                <th key={s.key} className="px-3 py-2 text-right font-semibold text-navy-600">
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...data].reverse().map((d) => (
              <tr key={d.date} className="border-t border-line">
                <td className="px-3 py-1.5 text-navy-700">{formatDay(d.date, unit)}</td>
                {series.map((s) => (
                  <td key={s.key} className="px-3 py-1.5 text-right text-ink tabular">
                    {format(d[s.key] || 0)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const { max, x, y } = geo;
  const path = (key) => data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[key] || 0).toFixed(1)}`).join(' ');
  const tickEvery = Math.max(1, Math.ceil(n / 7));
  const onMove = (e) => {
    const rect = svgRef.current.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((px - PAD.left) / (W - PAD.left - padRight)) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };
  const h = hover !== null ? data[hover] : null;
  const hx = hover !== null ? x(hover) : 0;

  // end labels: nudge apart so they never overlap
  const ends = series
    .map((s) => ({ ...s, y: y(data[n - 1][s.key] || 0) }))
    .sort((a, b) => a.y - b.y)
    .reduce((acc, s) => [...acc, { ...s, ly: acc.length ? Math.max(s.y, acc[acc.length - 1].ly + 13) : s.y }], []);

  return (
    <div>
      {multi && (
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-navy-700" aria-label="Legend">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 rounded-full" style={{ background: s.color }} aria-hidden />
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${height}`}
          className="h-auto w-full touch-none select-none"
          role="img"
          aria-label={ariaLabel}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {[0, 0.5, 1].map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - padRight} y1={y(max * t)} y2={y(max * t)} stroke={CHART_INK.grid} strokeDasharray={t ? '3 4' : undefined} />
              <text x={PAD.left - 8} y={y(max * t) + 3.5} textAnchor="end" fill={CHART_INK.axis} className="text-[10px] tabular-nums">
                {format(max * t, true)}
              </text>
            </g>
          ))}
          {data.map((d, i) =>
            i % tickEvery === 0 || i === n - 1 ? (
              <text key={d.date} x={x(i)} y={height - 6} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fill={CHART_INK.axis} className="text-[10px]">
                {formatDay(d.date, unit)}
              </text>
            ) : null
          )}
          {!multi && <path d={`${path(series[0].key)} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={series[0].color} opacity="0.1" />}
          {series.map((s) => (
            <path key={s.key} d={path(s.key)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {series.map((s) => (
            <circle key={s.key} cx={x(n - 1)} cy={y(data[n - 1][s.key] || 0)} r="4" fill={s.color} stroke={CHART_INK.surface} strokeWidth="2" />
          ))}
          {multi &&
            ends.map((s) => (
              <text key={s.key} x={x(n - 1) + 9} y={s.ly + 3.5} fill="#2a3a55" className="text-[10.5px] font-medium">
                {s.label}
              </text>
            ))}
          {h && (
            <g pointerEvents="none">
              <line x1={hx} x2={hx} y1={PAD.top} y2={height - PAD.bottom} stroke="#9aa8c2" strokeDasharray="3 3" />
              {series.map((s) => (
                <circle key={s.key} cx={hx} cy={y(h[s.key] || 0)} r="4.5" fill={s.color} stroke={CHART_INK.surface} strokeWidth="2" />
              ))}
            </g>
          )}
        </svg>
        {h && (
          <div
            className={cn('pointer-events-none absolute top-1 z-10 min-w-36 rounded-lg bg-navy-950 px-3 py-2 text-[12px] text-white shadow-pop', hover > n / 2 ? '-translate-x-full -ml-3' : 'ml-3')}
            style={{ left: `${(hx / W) * 100}%` }}
            role="status"
          >
            <p className="mb-1 font-semibold">{formatDay(h.date, unit, true)}</p>
            {series.map((s) => (
              <p key={s.key} className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5 text-white/80">
                  <span className="size-2 rounded-full" style={{ background: s.color }} />
                  {s.label}
                </span>
                <span className="font-semibold tabular-nums">{format(h[s.key] || 0)}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
