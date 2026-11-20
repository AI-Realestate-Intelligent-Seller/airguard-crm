import { cn } from '@/utils/cn';

/** items: [{ label, value, icon? }] — label/value pairs for detail panels. */
export default function DescriptionList({ items, className, columns = 2 }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-4', columns === 2 ? 'sm:grid-cols-2' : 'grid-cols-1', className)}>
      {items.map(({ label, value, icon: Icon }) => (
        <div key={label} className="min-w-0">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-muted">
            {Icon && <Icon className="size-3.5" />}
            {label}
          </dt>
          <dd className="mt-1 truncate text-[13.5px] font-medium text-ink">{value ?? <span className="text-subtle">—</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
