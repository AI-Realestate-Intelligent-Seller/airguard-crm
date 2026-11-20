import { Tooltip } from '@/components/ui';
import { formatDateTime, relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import { metaFor } from './notificationMeta';

/** One notification: category icon, title, details, who/when, unread dot. Click opens its record. */
export default function NotificationItem({ notification: n, onOpen, compact = false, actions, leading }) {
  const meta = metaFor(n);
  const Icon = meta.icon;
  return (
    <li className={cn('group relative flex gap-3 transition-colors hover:bg-mist-100/70', compact ? 'px-4 py-3' : 'px-5 py-3.5', !n.read && 'bg-brand-50/50')}>
      {leading}
      <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full', meta.tint)} aria-hidden>
        <Icon className="size-4" />
      </span>
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 cursor-pointer text-left focus-visible:outline-none" aria-label={`${n.read ? '' : 'Unread: '}${n.title}`}>
        <p className={cn('text-[13px] leading-snug text-ink', !n.read && 'font-semibold')}>{n.title}</p>
        {n.body && <p className={cn('mt-0.5 text-[12.5px] text-muted', compact ? 'line-clamp-1' : 'line-clamp-2')}>{n.body}</p>}
        <p className="mt-1 text-[11.5px] text-subtle">
          <Tooltip content={formatDateTime(n.createdAt)}>
            <span>{relativeTime(n.createdAt)}</span>
          </Tooltip>
          {n.actorName && ` · ${n.actorName}`}
          {!compact && ` · ${meta.label}`}
        </p>
      </button>
      {actions}
      {!n.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-brand-500" aria-hidden />}
    </li>
  );
}
