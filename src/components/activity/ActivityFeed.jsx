import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Globe } from 'lucide-react';
import { cn } from '@/utils/cn';
import { dayLabel, formatDateTime, formatTime, relativeTime } from '@/utils/format';
import { entityLink, getActivityMeta, toneClasses } from './activityMeta';
import Tooltip from '@/components/ui/Tooltip';
import Skeleton from '@/components/ui/Skeleton';

const FIELD_LABELS = {
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email',
  phone: 'Phone',
  jobTitle: 'Job title',
  department: 'Department',
  status: 'Status',
  owner: 'Owner',
  assignee: 'Assignee',
  priority: 'Priority',
  category: 'Topic',
  subject: 'Subject',
  brand: 'Brand',
  productName: 'Product',
  type: 'Type',
  durationMinutes: 'Duration (min)',
  location: 'Location',
  notes: 'Notes',
  customerMessage: 'Customer message',
  preferredDate: 'Preferred date',
  preferredTime: 'Preferred time',
  organization: 'Organization',
  title: 'Title',
  subtitle: 'Subtitle',
  shortTitle: 'Short title',
  author: 'Author',
  description: 'Description',
  price: 'Price',
  coverId: 'Cover',
  spineColor: 'Spine color',
  featured: 'Featured',
  slug: 'Web address',
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const show = (v) => (v === null || v === undefined || v === '' ? null : typeof v === 'string' && ISO_DATE.test(v) ? formatDateTime(v) : String(v).replace(/_/g, ' '));

const shortAgent = (ua = '') => {
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : null;
  const os = /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Linux/.test(ua) ? 'Linux' : null;
  return [browser, os].filter(Boolean).join(' on ') || null;
};

function Details({ item }) {
  const changes = item.metadata?.changes;
  const perms = item.metadata?.permissions;
  if (changes && Object.keys(changes).length) {
    return (
      <ul className="mt-2 space-y-1 rounded-lg border border-line bg-surface-muted p-2.5 text-xs">
        {Object.entries(changes).map(([field, [from, to]]) => (
          <li key={field} className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-navy-700">{FIELD_LABELS[field] || field}</span>
            <span className="text-subtle line-through">{show(from) || 'empty'}</span>
            <span className="text-subtle">→</span>
            <span className="font-medium text-ink">{show(to) || 'empty'}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (perms && !Array.isArray(perms) && (perms.added?.length || perms.removed?.length)) {
    return (
      <div className="mt-2 flex flex-wrap gap-1 rounded-lg border border-line bg-surface-muted p-2.5 text-[11px]">
        {perms.added.map((p) => (
          <span key={`+${p}`} className="rounded bg-emerald-100 px-1.5 py-0.5 font-medium text-emerald-800">+ {p}</span>
        ))}
        {perms.removed.map((p) => (
          <span key={`-${p}`} className="rounded bg-danger-100 px-1.5 py-0.5 font-medium text-danger-800">− {p}</span>
        ))}
      </div>
    );
  }
  return null;
}

function ActivityItem({ item, showActor }) {
  const [open, setOpen] = useState(false);
  const meta = getActivityMeta(item.action);
  const Icon = meta.icon;
  const expandable = !!(item.metadata?.changes || (item.metadata?.permissions && !Array.isArray(item.metadata.permissions)));
  const agent = shortAgent(item.userAgent || '');

  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      <span className="absolute top-9 bottom-0 left-[15px] w-px bg-line group-last/day:hidden" aria-hidden />
      <span className={cn('relative z-[1] flex size-8 shrink-0 items-center justify-center rounded-full ring-4 ring-surface', toneClasses[meta.tone])}>
        <Icon className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <p className="text-[13.5px] leading-snug text-navy-700">
          {showActor && (
            <>
              {item.actorId ? (
                <Link to={`/users/${item.actorId}`} className="font-semibold text-ink hover:underline">
                  {item.actorName}
                </Link>
              ) : (
                <span className="font-semibold text-ink">{item.actorName || 'System'}</span>
              )}{' '}
            </>
          )}
          {!showActor && <span className="font-semibold text-ink">{item.actorName} </span>}
          {entityLink(item) ? (
            <Link to={entityLink(item)} className="hover:text-ink hover:underline">
              {item.description}
            </Link>
          ) : (
            item.description
          )}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-subtle">
          <Tooltip content={formatDateTime(item.createdAt)}>
            <time dateTime={item.createdAt} className="tabular">
              {formatTime(item.createdAt)} · {relativeTime(item.createdAt)}
            </time>
          </Tooltip>
          {(item.ip || agent) && (
            <span className="inline-flex items-center gap-1">
              <Globe className="size-3" />
              {[agent, item.ip].filter(Boolean).join(' · ')}
            </span>
          )}
          {expandable && (
            <button type="button" onClick={() => setOpen((o) => !o)} className="inline-flex cursor-pointer items-center gap-0.5 font-medium text-navy-600 hover:text-ink" aria-expanded={open}>
              {open ? 'Hide' : 'Show'} details
              <ChevronDown className={cn('size-3 transition-transform', open && 'rotate-180')} />
            </button>
          )}
        </div>
        {open && <div className="animate-fade-in"><Details item={item} /></div>}
      </div>
    </li>
  );
}

/** Timeline grouped by day. */
export default function ActivityFeed({ items = [], loading, showActor = true, skeleton = 5 }) {
  if (loading && !items.length) {
    return (
      <div className="space-y-5">
        {Array.from({ length: skeleton }).map((_, i) => (
          <div key={i} className="flex gap-3">
            <Skeleton className="size-8 rounded-full" />
            <div className="flex-1 space-y-2 pt-1">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const groups = items.reduce((acc, item) => {
    const key = dayLabel(item.createdAt);
    (acc[key] ||= []).push(item);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {Object.entries(groups).map(([day, dayItems]) => (
        <section key={day}>
          <h4 className="mb-3 font-sans text-[11.5px] font-semibold tracking-wider text-subtle uppercase">{day}</h4>
          <ol className="group/day">
            {dayItems.map((item) => (
              <ActivityItem key={item.id} item={item} showActor={showActor} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
