import { Check } from 'lucide-react';
import { cn } from '@/utils/cn';

/** steps: [{ label, description? }], current: index. Completed steps are clickable via onStepClick. */
export default function Stepper({ steps, current, onStepClick, className }) {
  return (
    <ol className={cn('flex items-center gap-2', className)}>
      {steps.map((step, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={step.label} className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              disabled={!done || !onStepClick}
              onClick={() => onStepClick?.(i)}
              className={cn('flex min-w-0 items-center gap-2.5 text-left', done && onStepClick && 'cursor-pointer')}
              aria-current={active ? 'step' : undefined}
            >
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-all duration-300',
                  done && 'bg-navy-900 text-white',
                  active && 'bg-brand-500 text-white ring-4 ring-brand-100',
                  !done && !active && 'bg-mist-200 text-navy-500'
                )}
              >
                {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <span className="hidden min-w-0 sm:block">
                <span className={cn('block truncate text-[13px] font-semibold', active || done ? 'text-ink' : 'text-muted')}>{step.label}</span>
                {step.description && <span className="block truncate text-xs text-subtle">{step.description}</span>}
              </span>
            </button>
            {i < steps.length - 1 && (
              <span className="h-px min-w-4 flex-1 bg-line-strong">
                <span className={cn('block h-full bg-navy-900 transition-all duration-500', done ? 'w-full' : 'w-0')} />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
