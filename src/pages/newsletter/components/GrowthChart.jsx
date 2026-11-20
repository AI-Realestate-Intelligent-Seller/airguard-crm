import { useMemo, useRef, useState } from 'react';
import { cn } from '@/utils/cn';

/**
 * Newsletter growth: total subscribers (line, top) + daily sign-ups / unsubscribes
 * (bars around a zero baseline, bottom). Two panels share the x-axis — never two y-scales.
 * Colors validated with the dataviz palette checker (CVD + contrast pass).
 */
export const SERIES = {
  total: '#172236',
  subscribed: '#4067b1',
  unsubscribed: '#d14343',
};

const W = 720;
const LINE_H = 150;
const BAR_H = 90;
const GAP = 22;
const PAD = { left: 40, right: 12, top: 10, bottom: 22 };

const niceMax = (v) => {
  if (v <= 4) return Math.max(1, Math.ceil(v));
  const pow = 10 ** Math.floor(Math.log10(v));
  return Math.ceil(v / pow) * pow;
};

const fmtDay = (iso, opts = { month: 'short', day: 'numeric' }) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, opts);

export default function GrowthChart({ series = [], showTable }) {
  const [hover, setHover] = useState(null);
  const svgRef = useRef(null);
  const n = series.length;

  const geo = useMemo(() => {
    const innerW = W - PAD.left - PAD.right;
    const x = (i) => PAD.left + (n <= 1 ? innerW / 2 : (i * innerW) / (n - 1));
    const step = n > 1 ? innerW / (n - 1) : innerW;
    const totals = series.map((d) => d.total);
    const minT = Math.min(...totals, 0);
    const maxT = niceMax(Math.max(...totals, 1));
    const yLine = (v) => PAD.top + LINE_H - ((v - minT) / (maxT - minT || 1)) * LINE_H;
    const barTop = PAD.top + LINE_H + GAP;
    const maxUp = niceMax(Math.max(...series.map((d) => d.subscribed), 1));
    const maxDown = niceMax(Math.max(...series.map((d) => d.unsubscribed), 1));
    const span = maxUp + maxDown;
    const zero = barTop + (maxUp / span) * BAR_H;
    const yBar = (v) => zero - (v / span) * BAR_H;
    return { x, step, yLine, maxT, minT, barTop, zero, yBar, maxUp, maxDown };
  }, [series, n]);

  if (!n) return null;
  const { x, step, yLine, maxT, minT, barTop, zero, yBar, maxUp, maxDown } = geo;
  const H = barTop + BAR_H + PAD.bottom;
  const barW = Math.max(2, Math.min(14, step * 0.55));
  const linePath = series.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${yLine(d.total).toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${x(n - 1)},${yLine(minT)} L${x(0)},${yLine(minT)} Z`;
  const tickEvery = Math.ceil(n / 7);

  const onMove = (e) => {
    const rect = svgRef.current.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((px - PAD.left) / (W - PAD.left - PAD.right)) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };

  const h = hover !== null ? series[hover] : null;
  const hx = hover !== null ? x(hover) : 0;

  // rounded data-end, square at the baseline
  const bar = (cx, y0, y1, color, key) => {
    const top = Math.min(y0, y1);
    const height = Math.abs(y1 - y0);
    if (height < 0.5) return null;
    const r = Math.min(4, height, barW / 2);
    const up = y1 < y0;
    const l = cx - barW / 2;
    const rr = l + barW;
    const d = up
      ? `M${l},${y0} V${top + r} Q${l},${top} ${l + r},${top} H${rr - r} Q${rr},${top} ${rr},${top + r} V${y0} Z`
      : `M${l},${y0} V${top + height - r} Q${l},${top + height} ${l + r},${top + height} H${rr - r} Q${rr},${top + height} ${rr},${top + height - r} V${y0} Z`;
    return <path key={key} d={d} fill={color} />;
  };

  return (
    <div>
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-none select-none"
          role="img"
          aria-label="Subscribers over time, with daily sign-ups and unsubscribes"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {/* line panel grid */}
          {[0, 0.5, 1].map((t) => {
            const v = minT + (maxT - minT) * t;
            const y = yLine(v);
            return (
              <g key={t}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke="#e1e6ef" strokeDasharray={t ? '3 4' : undefined} />
                <text x={PAD.left - 8} y={y + 3.5} textAnchor="end" className="fill-[#7586a6] text-[10px] tabular-nums">
                  {Math.round(v)}
                </text>
              </g>
            );
          })}
          <path d={areaPath} fill={SERIES.total} opacity="0.06" />
          <path d={linePath} fill="none" stroke={SERIES.total} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={x(n - 1)} cy={yLine(series[n - 1].total)} r="4" fill={SERIES.total} stroke="#fff" strokeWidth="2" />

          {/* bar panel */}
          <text x={PAD.left - 8} y={yBar(maxUp) + 3.5} textAnchor="end" className="fill-[#7586a6] text-[10px] tabular-nums">
            +{maxUp}
          </text>
          <text x={PAD.left - 8} y={yBar(-maxDown) + 3.5} textAnchor="end" className="fill-[#7586a6] text-[10px] tabular-nums">
            −{maxDown}
          </text>
          {series.map((d, i) => (
            <g key={d.date} opacity={hover === null || hover === i ? 1 : 0.45}>
              {bar(x(i), zero - 1, yBar(d.subscribed) - 1, SERIES.subscribed, 'up')}
              {bar(x(i), zero + 1, yBar(-d.unsubscribed) + 1, SERIES.unsubscribed, 'down')}
            </g>
          ))}
          <line x1={PAD.left} x2={W - PAD.right} y1={zero} y2={zero} stroke="#cdd5e3" />

          {/* x axis */}
          {series.map((d, i) =>
            i % tickEvery === 0 || i === n - 1 ? (
              <text key={d.date} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} className="fill-[#7586a6] text-[10px]">
                {fmtDay(d.date)}
              </text>
            ) : null
          )}

          {/* crosshair */}
          {h && (
            <g pointerEvents="none">
              <line x1={hx} x2={hx} y1={PAD.top} y2={barTop + BAR_H} stroke="#172236" strokeOpacity="0.35" />
              <circle cx={hx} cy={yLine(h.total)} r="4.5" fill={SERIES.total} stroke="#fff" strokeWidth="2" />
            </g>
          )}
        </svg>

        {h && (
          <div
            className="pointer-events-none absolute top-2 z-10 w-48 rounded-xl border border-line bg-white px-3 py-2.5 text-xs shadow-pop"
            style={{ left: `clamp(0px, calc(${(hx / W) * 100}% ${hx / W > 0.6 ? '- 13rem' : '+ 0.75rem'}), calc(100% - 12rem))` }}
          >
            <p className="mb-1.5 font-semibold text-ink">{fmtDay(h.date, { weekday: 'short', month: 'short', day: 'numeric' })}</p>
            <Row color={SERIES.total} label="Subscribers" value={h.total} />
            <Row color={SERIES.subscribed} label="Signed up" value={`+${h.subscribed}`} />
            <Row color={SERIES.unsubscribed} label="Unsubscribed" value={h.unsubscribed ? `−${h.unsubscribed}` : '0'} />
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-navy-700">
        <Legend color={SERIES.total} label="Total subscribers" line />
        <Legend color={SERIES.subscribed} label="Sign-ups per day" />
        <Legend color={SERIES.unsubscribed} label="Unsubscribes per day" />
      </div>

      {showTable && (
        <div className="mt-4 max-h-64 overflow-auto rounded-lg border border-line">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-surface-muted text-[11px] tracking-wide text-navy-500 uppercase">
              <tr>
                <th className="px-3 py-2">Day</th>
                <th className="px-3 py-2 text-right">Signed up</th>
                <th className="px-3 py-2 text-right">Unsubscribed</th>
                <th className="px-3 py-2 text-right">Subscribers</th>
              </tr>
            </thead>
            <tbody>
              {[...series].reverse().map((d) => (
                <tr key={d.date} className="border-t border-line">
                  <td className="px-3 py-1.5">{fmtDay(d.date, { weekday: 'short', month: 'short', day: 'numeric' })}</td>
                  <td className="px-3 py-1.5 text-right tabular">{d.subscribed}</td>
                  <td className="px-3 py-1.5 text-right tabular">{d.unsubscribed}</td>
                  <td className="px-3 py-1.5 text-right font-medium tabular">{d.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Row({ color, label, value }) {
  return (
    <p className="flex items-center gap-2 py-0.5">
      <span className="size-2 rounded-full" style={{ background: color }} />
      <span className="flex-1 text-muted">{label}</span>
      <span className="font-semibold text-ink tabular">{value}</span>
    </p>
  );
}

function Legend({ color, label, line }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn(line ? 'h-0.5 w-3.5 rounded-full' : 'size-2.5 rounded-[3px]')} style={{ background: color }} />
      {label}
    </span>
  );
}
