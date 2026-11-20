import { Avatar } from '@/components/ui';
import { cn } from '@/utils/cn';

/** Avatar + name + secondary line, for contacts and staff in tables. */
export default function PersonCell({ person, secondary, size = 'sm', className, empty = 'Unassigned' }) {
  if (!person) return <span className="text-[13px] text-subtle italic">{empty}</span>;
  const name = person.fullName || [person.firstName, person.lastName].filter(Boolean).join(' ') || person.email;
  return (
    <div className={cn('flex min-w-0 items-center gap-2.5', className)}>
      <Avatar user={person} size={size} />
      <div className="min-w-0">
        <p className="truncate font-medium text-ink">{name}</p>
        {secondary && <p className="truncate text-[12.5px] text-muted">{secondary}</p>}
      </div>
    </div>
  );
}

export const personName = (p) => (p ? p.fullName || [p.firstName, p.lastName].filter(Boolean).join(' ') || p.email : '');
