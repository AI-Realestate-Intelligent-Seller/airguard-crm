import { useId } from 'react';
import { cn } from '@/utils/cn';

export default function Switch({ checked, onChange, disabled, label, description, size = 'md', className, id: idProp, 'aria-label': ariaLabel }) {
  const autoId = useId();
  const id = idProp || autoId;
  const track = size === 'sm' ? 'h-5 w-9' : 'h-6 w-11';
  const knob = size === 'sm' ? 'size-4 data-[on=true]:translate-x-4' : 'size-5 data-[on=true]:translate-x-5';

  const control = (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={!!checked}
      aria-label={label ? undefined : ariaLabel}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={cn(
        'relative inline-flex shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:shadow-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
        track,
        checked ? 'bg-emerald-600' : 'bg-navy-200'
      )}
    >
      <span data-on={!!checked} className={cn('rounded-full bg-white shadow-sm transition-transform duration-200', knob)} />
    </button>
  );

  if (!label) return control;
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <label htmlFor={id} className="cursor-pointer">
        <span className="block text-[13px] font-medium text-ink">{label}</span>
        {description && <span className="block text-xs text-muted">{description}</span>}
      </label>
      {control}
    </div>
  );
}
