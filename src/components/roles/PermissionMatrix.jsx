import { useSelector } from 'react-redux';
import { Lock } from 'lucide-react';
import { cn } from '@/utils/cn';
import { expandPermissions } from '@/utils/permissions';
import Checkbox from '@/components/ui/Checkbox';

const ACTION_ORDER = ['read', 'create', 'update', 'delete', 'assign', 'approve', 'publish', 'manage'];

/**
 * Modules × actions grid. Editable when `onChange` is passed.
 * value: permission list (may contain "*" or "<module>:*"); onChange gets an explicit list.
 */
export default function PermissionMatrix({ value = [], onChange, locked }) {
  const { modules, actionLabels } = useSelector((s) => s.meta.permissions);
  const granted = new Set(expandPermissions(value, modules));
  const editable = !!onChange && !locked;
  const columns = ACTION_ORDER.filter((a) => modules.some((m) => m.actions.includes(a)));

  const emit = (next) => onChange?.(expandPermissions([...next], modules));

  const toggle = (perm, on) => {
    const next = new Set(granted);
    if (on) next.add(perm);
    else next.delete(perm);
    // "View" is required for any other action of the module
    const [mod, action] = perm.split(':');
    const m = modules.find((x) => x.key === mod);
    if (on && action !== 'read' && m.actions.includes('read')) next.add(`${mod}:read`);
    if (!on && action === 'read') m.actions.forEach((a) => next.delete(`${mod}:${a}`));
    emit(next);
  };

  const toggleModule = (m, on) => {
    const next = new Set(granted);
    m.actions.forEach((a) => (on ? next.add(`${m.key}:${a}`) : next.delete(`${m.key}:${a}`)));
    emit(next);
  };

  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left">
        <thead>
          <tr className="bg-surface-muted">
            <th className="border-b border-line px-4 py-2.5 text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase">Module</th>
            {columns.map((a) => (
              <th key={a} className="w-[76px] border-b border-line px-2 py-2.5 text-center text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase">
                {actionLabels[a] || a}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {modules.map((m) => {
            const count = m.actions.filter((a) => granted.has(`${m.key}:${a}`)).length;
            const all = count === m.actions.length;
            return (
              <tr key={m.key} className={cn('transition-colors', count > 0 && 'bg-mist-50')}>
                <td className="border-b border-line px-4 py-3 group-last:border-0">
                  <div className="flex items-center gap-3">
                    {editable ? (
                      <Checkbox checked={all} indeterminate={count > 0 && !all} onChange={(on) => toggleModule(m, on)} aria-label={`All ${m.label} permissions`} />
                    ) : (
                      <span className={cn('size-2 rounded-full', all ? 'bg-emerald-500' : count ? 'bg-amber-400' : 'bg-navy-200')} />
                    )}
                    <div>
                      <p className="text-[13.5px] font-medium text-ink">{m.label}</p>
                      <p className="text-xs text-muted">{m.description}</p>
                    </div>
                  </div>
                </td>
                {columns.map((a) => {
                  const perm = `${m.key}:${a}`;
                  const available = m.actions.includes(a);
                  return (
                    <td key={a} className="border-b border-line px-2 py-3 text-center">
                      {!available ? (
                        <span className="text-line-strong">—</span>
                      ) : editable ? (
                        <span className="inline-flex justify-center">
                          <Checkbox checked={granted.has(perm)} onChange={(on) => toggle(perm, on)} aria-label={`${actionLabels[a]} ${m.label}`} />
                        </span>
                      ) : granted.has(perm) ? (
                        <span className="inline-flex size-5 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-700" aria-label="Allowed">
                          ✓
                        </span>
                      ) : (
                        <span className="inline-block size-1.5 rounded-full bg-navy-200" aria-label="Not allowed" />
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      {locked && (
        <p className="flex items-center gap-2 border-t border-line bg-surface-muted px-4 py-2.5 text-xs text-muted">
          <Lock className="size-3.5" /> Super Admin always has every permission, including modules added in the future.
        </p>
      )}
    </div>
  );
}
