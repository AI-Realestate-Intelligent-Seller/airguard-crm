import { forwardRef, useEffect, useRef } from 'react';
import { Check, Minus } from 'lucide-react';
import { cn } from '@/utils/cn';

const Checkbox = forwardRef(function Checkbox({ checked, indeterminate, onChange, disabled, label, description, className, id, ...props }, ref) {
  const inner = useRef(null);
  useEffect(() => {
    if (inner.current) inner.current.indeterminate = !!indeterminate;
  }, [indeterminate]);

  const box = (
    <span className="relative inline-flex size-4.5 shrink-0">
      <input
        ref={(el) => {
          inner.current = el;
          if (typeof ref === 'function') ref(el);
          else if (ref) ref.current = el;
        }}
        id={id}
        type="checkbox"
        checked={!!checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.checked, e)}
        className="peer absolute inset-0 cursor-pointer appearance-none rounded-[5px] border border-line-strong bg-white transition-colors checked:border-navy-900 checked:bg-navy-900 indeterminate:border-navy-900 indeterminate:bg-navy-900 hover:border-navy-400 focus-visible:shadow-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        {...props}
      />
      {indeterminate ? (
        <Minus className="pointer-events-none absolute inset-0 m-auto size-3 text-white" strokeWidth={3} />
      ) : (
        <Check className="pointer-events-none absolute inset-0 m-auto size-3 text-white opacity-0 peer-checked:opacity-100" strokeWidth={3} />
      )}
    </span>
  );

  if (!label) return <span className={className}>{box}</span>;
  return (
    <label className={cn('flex cursor-pointer items-start gap-2.5', disabled && 'cursor-not-allowed opacity-60', className)}>
      <span className="mt-px">{box}</span>
      <span>
        <span className="block text-[13px] font-medium text-ink">{label}</span>
        {description && <span className="block text-xs text-muted">{description}</span>}
      </span>
    </label>
  );
});

export default Checkbox;
