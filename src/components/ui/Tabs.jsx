import { useRef } from 'react';
import { cn } from '@/utils/cn';

/**
 * Underline tabs. items: [{ value, label, icon?, count? }]
 * Arrow keys move between tabs (roving focus).
 */
export default function Tabs({ items, value, onChange, className }) {
  const ref = useRef(null);
  const onKeyDown = (e) => {
    const i = items.findIndex((t) => t.value === value);
    let next;
    if (e.key === 'ArrowRight') next = items[(i + 1) % items.length];
    if (e.key === 'ArrowLeft') next = items[(i - 1 + items.length) % items.length];
    if (next) {
      e.preventDefault();
      onChange(next.value);
      requestAnimationFrame(() => ref.current?.querySelector(`[data-value="${next.value}"]`)?.focus());
    }
  };

  return (
    <div ref={ref} role="tablist" onKeyDown={onKeyDown} className={cn('flex gap-1 overflow-x-auto border-b border-line', className)}>
      {items.map(({ value: v, label, icon: Icon, count }) => {
        const selected = v === value;
        return (
          <button
            key={v}
            data-value={v}
            role="tab"
            type="button"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(v)}
            className={cn(
              'relative -mb-px flex cursor-pointer items-center gap-2 border-b-2 px-3 pt-2 pb-2.5 text-[13.5px] font-medium whitespace-nowrap transition-colors',
              selected ? 'border-brand-500 text-ink' : 'border-transparent text-muted hover:text-ink'
            )}
          >
            {Icon && <Icon className="size-4" />}
            {label}
            {count !== undefined && (
              <span className={cn('rounded-full px-1.5 py-px text-[11px] tabular', selected ? 'bg-navy-900 text-white' : 'bg-mist-200 text-navy-700')}>{count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Pill toggle for 2–4 options: [{ value, label, count? }] */
export function SegmentedControl({ items, value, onChange, size = 'md', className, 'aria-label': ariaLabel }) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn('inline-flex rounded-lg bg-mist-200 p-0.5', className)}>
      {items.map(({ value: v, label, count }) => {
        const selected = v === value;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(v)}
            className={cn(
              'flex cursor-pointer items-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-all',
              size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]',
              selected ? 'bg-white text-ink shadow-sm' : 'text-navy-600 hover:text-ink'
            )}
          >
            {label}
            {count !== undefined && <span className="text-[11px] text-subtle tabular">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}
