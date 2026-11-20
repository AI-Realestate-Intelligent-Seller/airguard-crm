import { Check, Crown } from 'lucide-react';
import { useSelector } from 'react-redux';
import { cn } from '@/utils/cn';
import { roleColor } from '@/utils/colors';
import { summarizePermissions } from '@/utils/permissions';

/** Selectable role card (radio) with a short permission summary. */
export default function RoleOptionCard({ role, selected, onSelect, disabled, disabledReason }) {
  const { modules, actionLabels } = useSelector((s) => s.meta.permissions);
  const c = roleColor(role.color);
  const isSuper = role.permissions?.includes('*');
  const summary = isSuper ? [] : summarizePermissions(role.permissions, modules, actionLabels).filter((m) => m.module !== 'dashboard');

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      title={disabled ? disabledReason : undefined}
      onClick={() => onSelect(role)}
      className={cn(
        'group relative flex w-full cursor-pointer flex-col gap-2 rounded-xl border bg-white p-3.5 text-left transition-all duration-150',
        selected ? 'border-navy-900 shadow-[0_0_0_1px_var(--color-navy-900)]' : 'border-line hover:border-navy-300 hover:shadow-card',
        disabled && 'cursor-not-allowed opacity-50 hover:border-line hover:shadow-none'
      )}
    >
      <div className="flex items-start gap-2.5">
        <span className={cn('mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg', c.soft)}>
          {isSuper ? <Crown className={cn('size-3.5', c.text)} /> : <span className={cn('size-2.5 rounded-full', c.dot)} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold text-ink">{role.name}</p>
          <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted">{role.description || 'Custom role'}</p>
        </div>
        <span className={cn('flex size-5 shrink-0 items-center justify-center rounded-full border transition-all', selected ? 'border-navy-900 bg-navy-900 text-white' : 'border-line-strong text-transparent')}>
          <Check className="size-3" strokeWidth={3} />
        </span>
      </div>
      <div className="flex flex-wrap gap-1 pl-[38px]">
        {isSuper ? (
          <span className="rounded-md bg-danger-50 px-1.5 py-0.5 text-[11px] font-medium text-danger-800">Full access to everything</span>
        ) : summary.length ? (
          summary.slice(0, 4).map((m) => (
            <span key={m.module} className="rounded-md bg-mist-200 px-1.5 py-0.5 text-[11px] font-medium text-navy-700">
              {m.label}
              <span className="text-navy-400"> · {m.full ? 'Full' : m.actions.join(', ')}</span>
            </span>
          ))
        ) : (
          <span className="text-[11px] text-subtle">Dashboard only</span>
        )}
        {summary.length > 4 && <span className="px-1 text-[11px] text-subtle">+{summary.length - 4} more</span>}
      </div>
    </button>
  );
}
