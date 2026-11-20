import { forwardRef } from 'react';
import { cn } from '@/utils/cn';
import Spinner from './Spinner';

const variants = {
  primary: 'bg-navy-900 text-white shadow-sm hover:bg-navy-800 active:bg-navy-950',
  accent: 'bg-brand-500 text-white shadow-sm hover:bg-brand-600 active:bg-brand-700',
  secondary: 'bg-white text-ink ring-1 ring-line-strong shadow-sm hover:bg-mist-50 hover:ring-navy-300',
  subtle: 'bg-mist-200 text-navy-800 hover:bg-mist-300',
  ghost: 'text-navy-700 hover:bg-mist-200/70 hover:text-ink',
  danger: 'bg-danger-700 text-white shadow-sm hover:bg-danger-800',
  'danger-ghost': 'text-danger-700 hover:bg-danger-50',
  link: 'text-navy-800 underline-offset-4 hover:underline px-0! h-auto!',
};

const sizes = {
  xs: 'h-7 gap-1 rounded-md px-2 text-xs',
  sm: 'h-8 gap-1.5 rounded-lg px-3 text-[13px]',
  md: 'h-9 gap-2 rounded-lg px-3.5 text-[13.5px]',
  lg: 'h-11 gap-2 rounded-xl px-5 text-sm',
};

const iconSizes = { xs: 'size-7', sm: 'size-8', md: 'size-9', lg: 'size-11' };

/**
 * <Button variant="accent" icon={Plus}>Add user</Button>
 * variants: primary (navy) · accent (brand blue) · secondary · subtle · ghost · danger · danger-ghost · link
 */
const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading = false, icon: Icon, iconRight: IconRight, className, children, disabled, type = 'button', ...props },
  ref
) {
  const iconClass = size === 'lg' ? 'size-4.5' : 'size-4';
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center font-medium whitespace-nowrap transition-all duration-150 select-none',
        'disabled:pointer-events-none disabled:opacity-50',
        variants[variant],
        sizes[size],
        className
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner className={iconClass} /> : Icon && <Icon className={iconClass} aria-hidden />}
      {children}
      {IconRight && !loading && <IconRight className={iconClass} aria-hidden />}
    </button>
  );
});

/** Square icon-only button. Always pass a `label` (used for aria-label + tooltip). */
export const IconButton = forwardRef(function IconButton({ icon: Icon, label, size = 'md', variant = 'ghost', className, ...props }, ref) {
  return (
    <Button ref={ref} variant={variant} size={size} aria-label={label} title={label} className={cn('px-0', iconSizes[size], className)} {...props}>
      <Icon className={size === 'xs' ? 'size-3.5' : 'size-4'} aria-hidden />
    </Button>
  );
});

export default Button;
