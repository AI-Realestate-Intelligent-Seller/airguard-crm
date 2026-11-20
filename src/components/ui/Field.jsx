import { cloneElement, forwardRef, isValidElement, useId } from 'react';
import { cn } from '@/utils/cn';

const controlBase =
  'block w-full rounded-lg border bg-white text-[13.5px] text-ink placeholder:text-subtle transition-shadow duration-150 ' +
  'focus:border-navy-400 focus:shadow-ring focus:outline-none disabled:cursor-not-allowed disabled:bg-mist-100 disabled:text-muted';

const stateClass = (error) => (error ? 'border-danger-500 shadow-[0_0_0_3px_rgb(209_67_67/0.12)]' : 'border-line-strong hover:border-navy-300');

/**
 * Label + control + hint/error. Wires ids and aria attributes into the single child.
 * <Field label="Email" hint="Work address" error={errors.email} required><Input … /></Field>
 */
export function Field({ label, hint, error, required, className, children, optional, id: idProp }) {
  const autoId = useId();
  const id = idProp || autoId;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const control = isValidElement(children)
    ? cloneElement(children, { id, 'aria-invalid': !!error || undefined, 'aria-describedby': describedBy, error: error || undefined })
    : children;

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={id} className="flex items-center gap-1 text-[13px] font-medium text-navy-800">
          {label}
          {required && <span className="text-danger-600" aria-hidden>*</span>}
          {optional && <span className="font-normal text-subtle">(optional)</span>}
        </label>
      )}
      {control}
      {error ? (
        <p id={`${id}-error`} className="animate-fade-in text-xs font-medium text-danger-700">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-xs text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export const Input = forwardRef(function Input({ icon: Icon, trailing, error, className, size = 'md', ...props }, ref) {
  return (
    <div className="relative">
      {Icon && <Icon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" aria-hidden />}
      <input
        ref={ref}
        className={cn(controlBase, stateClass(error), size === 'sm' ? 'h-8 px-2.5 text-[13px]' : 'h-10 px-3', Icon && 'pl-9', trailing && 'pr-10', className)}
        {...props}
      />
      {trailing && <div className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</div>}
    </div>
  );
});

export const Textarea = forwardRef(function Textarea({ error, className, rows = 3, ...props }, ref) {
  return <textarea ref={ref} rows={rows} className={cn(controlBase, stateClass(error), 'resize-y px-3 py-2', className)} {...props} />;
});

export const NativeSelect = forwardRef(function NativeSelect({ error, className, children, ...props }, ref) {
  return (
    <select ref={ref} className={cn(controlBase, stateClass(error), 'h-10 cursor-pointer appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 20 20%27 fill=%27%2355678a%27%3E%3Cpath d=%27M5.2 7.2a.75.75 0 0 1 1.06.02L10 11.17l3.74-3.95a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z%27/%3E%3C/svg%3E")] bg-[length:1.1rem] bg-[right_0.6rem_center] bg-no-repeat pr-9 pl-3', className)} {...props}>
      {children}
    </select>
  );
});
