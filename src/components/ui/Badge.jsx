import { cn } from '@/utils/cn';
import { roleColor } from '@/utils/colors';

const tones = {
  neutral: 'bg-mist-200 text-navy-700 ring-mist-400/60',
  navy: 'bg-navy-900 text-white ring-navy-900',
  accent: 'bg-aqua-50 text-aqua-800 ring-aqua-200',
  // 'coral' is still sent by the API for highlight tones (e.g. new / requested)
  coral: 'bg-aqua-50 text-aqua-800 ring-aqua-200',
  success: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  warning: 'bg-amber-50 text-amber-800 ring-amber-200',
  danger: 'bg-danger-100 text-danger-900 ring-danger-300',
  info: 'bg-navy-50 text-navy-700 ring-navy-200',
};

export default function Badge({ tone = 'neutral', dot, className, children, size = 'md' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap ring-1 ring-inset',
        size === 'sm' ? 'px-1.5 py-px text-[11px]' : 'px-2 py-0.5 text-xs',
        tones[tone] || tones.neutral,
        className
      )}
    >
      {dot && <span className={cn('size-1.5 rounded-full', dot === true ? 'bg-current' : dot)} />}
      {children}
    </span>
  );
}

/** Role pill colored by the role's own color. */
export function RoleBadge({ role, size, className }) {
  if (!role) return <Badge size={size}>No role</Badge>;
  const c = roleColor(role.color);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap ring-1 ring-inset',
        size === 'sm' ? 'px-1.5 py-px text-[11px]' : 'px-2 py-0.5 text-xs',
        c.badge,
        className
      )}
    >
      <span className={cn('size-1.5 rounded-full', c.dot)} />
      {role.name}
    </span>
  );
}

export function StatusBadge({ active, className }) {
  return (
    <Badge tone={active ? 'success' : 'neutral'} dot={active ? 'bg-emerald-500' : 'bg-navy-300'} className={className}>
      {active ? 'Active' : 'Inactive'}
    </Badge>
  );
}
