import { cn } from '@/utils/cn';
import { roleColor } from '@/utils/colors';
import Tooltip from '@/components/ui/Tooltip';

/** Stacked bar + legend of members per role. Clicking a role filters the table. */
export default function TeamComposition({ roles, byRole = [], total, activeRoleId, onSelect }) {
  const counts = Object.fromEntries(byRole.map((r) => [r.roleId, r.count]));
  const items = roles.map((r) => ({ ...r, count: counts[r.id] || 0 })).filter((r) => r.count > 0);
  if (!total) return null;

  return (
    <div className="space-y-3 px-5 py-4">
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-mist-200" role="img" aria-label="Members per role">
        {items.map((r) => (
          <Tooltip key={r.id} content={`${r.name}: ${r.count}`}>
            <span
              className={cn('h-full transition-all duration-500 first:rounded-l-full last:rounded-r-full', roleColor(r.color).bar, activeRoleId && activeRoleId !== r.id && 'opacity-25')}
              style={{ width: `${(r.count / total) * 100}%` }}
            />
          </Tooltip>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((r) => {
          const active = activeRoleId === r.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => onSelect(active ? '' : r.id)}
              aria-pressed={active}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                active ? 'border-navy-900 bg-navy-900 text-white' : 'border-line bg-white text-navy-700 hover:border-navy-300'
              )}
            >
              <span className={cn('size-2 rounded-full', roleColor(r.color).dot)} />
              {r.name}
              <span className={cn('tabular', active ? 'text-navy-200' : 'text-subtle')}>{r.count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
