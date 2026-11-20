import { Badge } from '@/components/ui';
import { useOptions } from '@/hooks/useOptions';

const dotByTone = {
  accent: 'bg-aqua-500',
  coral: 'bg-aqua-500', // API highlight tone
  info: 'bg-navy-500',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  neutral: 'bg-navy-300',
  danger: 'bg-danger-600',
};

/** Status-style badge for a value from a /meta option list, e.g. <OptionBadge list="ticketStatuses" value="open" />. */
export default function OptionBadge({ list, value, size, className }) {
  const options = useOptions(list);
  const opt = options.find((o) => o.value === value);
  const tone = opt?.tone || 'neutral';
  return (
    <Badge tone={tone} dot={dotByTone[tone]} size={size} className={className}>
      {opt?.label || value || '—'}
    </Badge>
  );
}

const priorityStyles = {
  urgent: 'bg-danger-600 text-white ring-danger-600',
  high: 'bg-danger-50 text-danger-800 ring-danger-200',
  normal: 'bg-navy-50 text-navy-700 ring-navy-200',
  low: 'bg-mist-200 text-navy-600 ring-mist-400/60',
};

const priorityBars = { urgent: 4, high: 3, normal: 2, low: 1 };

/** Ticket priority with a 4-step signal icon. */
export function PriorityBadge({ value, size = 'md' }) {
  const bars = priorityBars[value] || 0;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap ring-1 ring-inset ${size === 'sm' ? 'px-1.5 py-px text-[11px]' : 'px-2 py-0.5 text-xs'} ${priorityStyles[value] || priorityStyles.normal}`}
    >
      <span className="flex items-end gap-px" aria-hidden>
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className={`w-[2px] rounded-full bg-current ${n <= bars ? '' : 'opacity-25'}`} style={{ height: 3 + n * 2 }} />
        ))}
      </span>
      {value ? value[0].toUpperCase() + value.slice(1) : '—'}
    </span>
  );
}
