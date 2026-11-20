import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { AlarmClock, Archive, Ban, CheckCheck, Flame, Hourglass, Inbox, ListTodo, Plus, SearchX, Settings2, Timer, UserRound, UserX } from 'lucide-react';
import { Avatar, AvatarStack, Button, Card, DataTable, EmptyState, Kbd, PageHeader, Pagination, SearchInput, Select, Skeleton, StatCard, Tooltip } from '@/components/ui';
import { FilterChips, OptionBadge, PriorityBadge, brandDot } from '@/components/records';
import { getInboxesAsyncThunk, getInquiriesAsyncThunk, getInquiryStatsAsyncThunk } from '@/redux/pagesSlices/inquirySlice';
import { usePermission } from '@/hooks/usePermission';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useHotkey } from '@/hooks/useHotkey';
import { optionLabel, useOptions } from '@/hooks/useOptions';
import { formatDateTime, formatResponseTime, relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import { FollowUpText } from './components/FollowUp';
import { InboxTile } from './components/inboxLook';
import { ChannelIcon } from './components/InquiryBits';
import InboxSettingsDrawer from './components/InboxSettingsDrawer';
import NewInquiryDrawer from './components/NewInquiryDrawer';

/** Queues → API filters. */
const VIEWS = [
  { key: 'mine', label: 'My open inquiries', icon: UserRound, filter: { status: 'open', assigneeId: 'me' }, sort: 'followUpAt:asc', count: (s) => s.mine },
  { key: 'unassigned', label: 'Unassigned', icon: UserX, filter: { status: 'open', assigneeId: 'unassigned' }, count: (s) => s.unassigned, alert: true },
  { key: 'open', label: 'All open', icon: Inbox, filter: { status: 'open' }, count: (s) => s.open },
  { key: 'followup', label: 'Follow-up due', icon: AlarmClock, filter: { followUp: 'due' }, sort: 'followUpAt:asc', count: (s) => s.followUpDue, alert: true },
  { key: 'urgent', label: 'Urgent & high', icon: Flame, filter: { status: 'open', priority: 'urgent,high' }, sort: 'priority:desc', count: (s) => s.urgent },
  { key: 'pending', label: 'Waiting on customer', icon: Hourglass, filter: { status: 'pending' }, count: (s) => s.byStatus?.pending || 0 },
  { key: 'resolved', label: 'Resolved', icon: CheckCheck, filter: { status: 'resolved' }, count: (s) => s.byStatus?.resolved || 0 },
  { key: 'closed', label: 'Closed', icon: Archive, filter: { status: 'closed' }, count: (s) => s.byStatus?.closed || 0 },
  { key: 'spam', label: 'Spam', icon: Ban, filter: { status: 'spam' }, count: (s) => s.byStatus?.spam || 0 },
  { key: 'all', label: 'All inquiries', icon: ListTodo, filter: {} },
];

const DEFAULTS = { view: 'open', q: '', priority: '', channel: '', brand: '', sort: '', page: '1', limit: '25' };

export default function InboxPage() {
  const { inboxKey } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { inboxes, inboxesLoaded, list, stats, loadings } = useSelector((s) => s.inquiries);
  const priorities = useOptions('ticketPriorities');
  const channels = useOptions('inquiryChannels');
  const brands = useOptions('brands');
  const canCreate = usePermission('inquiries:create');
  const canManage = usePermission('inquiries:manage');
  const inbox = inboxes.find((b) => b.key === inboxKey);

  const [filters, setFilters] = useUrlFilters(DEFAULTS);
  const [search, setSearch] = useState(filters.q);
  const debouncedSearch = useDebouncedValue(search, 300);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);
  const searchRef = useRef(null);
  const view = VIEWS.find((v) => v.key === filters.view) || VIEWS[2];
  const sort = filters.sort || view.sort || 'lastMessageAt:desc';

  useHotkey('/', () => searchRef.current?.focus());
  useHotkey('n', () => canCreate && setCreating(true));

  useEffect(() => {
    if (debouncedSearch !== filters.q) setFilters({ q: debouncedSearch });
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const query = useMemo(
    () => ({
      inbox: inboxKey,
      page: Number(filters.page),
      limit: Number(filters.limit),
      sortBy: sort,
      ...view.filter,
      ...(filters.q && { search: filters.q }),
      ...(filters.priority && { priority: filters.priority }),
      ...(filters.channel && { channel: filters.channel }),
      ...(filters.brand && { brand: filters.brand }),
    }),
    [inboxKey, filters.page, filters.limit, sort, view, filters.q, filters.priority, filters.channel, filters.brand]
  );

  const load = useCallback(() => {
    dispatch(getInquiriesAsyncThunk(query));
    dispatch(getInquiryStatsAsyncThunk(inboxKey));
  }, [dispatch, query, inboxKey]);

  useEffect(() => {
    load();
  }, [load]);

  if (inboxesLoaded && !inbox) {
    return (
      <Card className="mt-6">
        <EmptyState icon={Inbox} title="Inbox not found" description="It may have been renamed or archived." action={<Button variant="secondary" onClick={() => navigate('/inquiries')}>All inboxes</Button>} />
      </Card>
    );
  }

  const chips = [
    filters.q && { key: 'q', label: `“${filters.q}”`, clear: () => { setSearch(''); setFilters({ q: '' }); } },
    filters.priority && { key: 'p', label: `${optionLabel(priorities, filters.priority)} priority`, clear: () => setFilters({ priority: '' }) },
    filters.channel && { key: 'c', label: optionLabel(channels, filters.channel), clear: () => setFilters({ channel: '' }) },
    filters.brand && { key: 'b', label: optionLabel(brands, filters.brand), clear: () => setFilters({ brand: '' }) },
  ].filter(Boolean);
  const clearAll = () => {
    setSearch('');
    setFilters({ q: '', priority: '', channel: '', brand: '' });
  };

  const columns = [
    { key: 'priority', header: 'Priority', sortable: true, className: 'w-24', cell: (q) => <PriorityBadge value={q.priority} size="sm" /> },
    {
      key: 'number',
      header: 'Inquiry',
      sortable: true,
      cell: (q) => (
        <div className="max-w-[460px] min-w-0">
          <p className="flex min-w-0 items-center gap-2">
            {q.status === 'new' && <span className="size-2 shrink-0 rounded-full bg-aqua-500" title="New" />}
            <span className={cn('truncate text-ink', q.status === 'new' ? 'font-semibold' : 'font-medium')}>{q.subject}</span>
            {q.brand && <span className={cn('size-1.5 shrink-0 rounded-full', brandDot(q.brand))} title={optionLabel(brands, q.brand)} />}
          </p>
          <p className="flex min-w-0 items-center gap-1.5 truncate text-[12.5px] text-muted">
            <ChannelIcon channel={q.channel} className="size-3 shrink-0" />
            <span className="font-medium text-navy-600 tabular">{q.reference}</span>·
            <span className="truncate">{q.contact ? `${q.contact.firstName} ${q.contact.lastName || ''}` : '—'}</span>
            {(q.productName || q.orderNumber) && <span className="truncate">· {[q.productName, q.orderNumber && `Order ${q.orderNumber}`].filter(Boolean).join(' · ')}</span>}
          </p>
        </div>
      ),
    },
    { key: 'status', header: 'Status', sortable: true, cell: (q) => <OptionBadge list="inquiryStatuses" value={q.status} /> },
    {
      key: 'assignee',
      header: 'Assignee',
      cell: (q) =>
        q.assignee ? (
          <Tooltip content={`${q.assignee.firstName} ${q.assignee.lastName || ''}`}>
            <span className="inline-flex items-center gap-2">
              <Avatar user={q.assignee} size="xs" />
              <span className="text-[13px] text-navy-800">{q.assignee.firstName}</span>
            </span>
          </Tooltip>
        ) : (
          <span className="text-[13px] font-medium text-amber-700">Unassigned</span>
        ),
    },
    { key: 'followUpAt', header: 'Follow up', sortable: true, cell: (q) => <FollowUpText value={q.followUpAt} className="text-[13px]" /> },
    {
      key: 'lastMessageAt',
      header: 'Updated',
      sortable: true,
      cell: (q) => (
        <Tooltip content={formatDateTime(q.lastMessageAt)}>
          <span className="whitespace-nowrap text-[13px] text-navy-600 tabular">{relativeTime(q.lastMessageAt)}</span>
        </Tooltip>
      ),
    },
  ];

  const team = inbox?.members || [];

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Inquiries', to: '/inquiries' }, { label: inbox?.name || '…' }]}
        title={
          inbox ? (
            <span className="flex items-center gap-3">
              <InboxTile inbox={inbox} />
              {inbox.name}
            </span>
          ) : (
            <Skeleton className="h-8 w-56" />
          )
        }
        description={inbox?.description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {team.length > 0 ? (
              <Tooltip content={`Team: ${team.map((m) => m.firstName).join(', ')}${inbox?.autoAssign ? ' · new inquiries rotate between them' : ''}`}>
                <span className="mr-1 flex items-center">
                  <AvatarStack users={team} max={4} size="sm" />
                </span>
              </Tooltip>
            ) : (
              inbox && <span className="mr-1 text-xs font-medium text-amber-700">No team: inquiries stay unassigned</span>
            )}
            {canManage && inbox && (
              <Button variant="secondary" icon={Settings2} onClick={() => setEditing(true)}>
                Settings
              </Button>
            )}

                   
            {canCreate && (
              <Tooltip content={<span className="flex items-center gap-1.5">Shortcut <Kbd className="h-4 border-navy-700 bg-navy-800 text-white shadow-none">N</Kbd></span>}>
                <Button variant="accent" icon={Plus} onClick={() => setCreating(true)}>
                  New inquiry
                </Button>
              </Tooltip>
            )}
          </div>
        }
      />

      <div className="mb-6 grid animate-slide-up grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Open" value={stats?.open ?? '–'} icon={Inbox} accent="navy" loading={!stats} hint={stats ? `${stats.byStatus?.new || 0} new` : undefined} onClick={() => setFilters({ view: 'open', sort: '' })} active={view.key === 'open'} />
        <StatCard label="Unassigned" value={stats?.unassigned ?? '–'} icon={UserX} accent="accent" loading={!stats} hint="Open, no owner" onClick={() => setFilters({ view: 'unassigned', sort: '' })} active={view.key === 'unassigned'} />
        <StatCard label="Follow-ups due" value={stats?.followUpDue ?? '–'} icon={AlarmClock} accent="mist" loading={!stats} hint="Date has passed" onClick={() => setFilters({ view: 'followup', sort: '' })} active={view.key === 'followup'} />
        <StatCard label="Avg. first response" value={stats ? formatResponseTime(stats.avgFirstResponseMinutes) : '–'} icon={Timer} accent="mist" loading={!stats} hint="Last 30 days" />
      </div>

      <div className="grid animate-slide-up gap-5 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Queues" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:sticky lg:top-20 lg:mx-0 lg:block lg:space-y-0.5 lg:self-start lg:px-0 lg:pb-0">
          <p className="mb-2 hidden px-2.5 text-[10.5px] font-semibold tracking-[0.12em] text-navy-500 uppercase lg:block">Queues</p>
          {VIEWS.map((v) => {
            const active = v.key === view.key;
            const Icon = v.icon;
            const count = stats && v.count ? v.count(stats) : null;
            return (
              <button
                key={v.key}
                type="button"
                onClick={() => setFilters({ view: v.key, sort: '' })}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex shrink-0 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] font-medium whitespace-nowrap transition-colors lg:w-full',
                  active ? 'bg-navy-900 text-white' : 'text-navy-700 hover:bg-mist-100 hover:text-ink'
                )}
              >
                <Icon className={cn('size-4 shrink-0', active ? 'text-aqua-300' : 'text-navy-400')} />
                <span className="flex-1 truncate">{v.label}</span>
                {count !== null && count > 0 && (
                  <span className={cn('rounded-full px-1.5 py-px text-[11px] tabular', active ? 'bg-white/15 text-white' : v.alert ? 'bg-amber-100 text-amber-800' : 'bg-mist-200 text-navy-700')}>{count}</span>
                )}
              </button>
            );
          })}
        </nav>

        <Card className="min-w-0">
          <div className="flex flex-col gap-3 border-b border-line bg-surface-muted/60 px-5 py-3 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1 lg:max-w-xs">
              <SearchInput ref={searchRef} value={search} onChange={setSearch} placeholder="Search subject, customer, order or INQ-…" aria-label="Search inquiries" />
              {!search && <Kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 sm:inline-flex">/</Kbd>}
            </div>
            <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
              <Select size="sm" className="w-36" aria-label="Filter by priority" value={filters.priority} onChange={(v) => setFilters({ priority: v })} options={[{ value: '', label: 'Any priority' }, ...priorities]} />
              <Select size="sm" className="w-40" aria-label="Filter by channel" value={filters.channel} onChange={(v) => setFilters({ channel: v })} options={[{ value: '', label: 'Any channel' }, ...channels]} />
              <Select size="sm" className="w-40" aria-label="Filter by brand" value={filters.brand} onChange={(v) => setFilters({ brand: v })} options={[{ value: '', label: 'All brands' }, ...brands.map((b) => ({ ...b, dot: brandDot(b.value) }))]} />
            </div>
          </div>
          <FilterChips chips={chips} total={list.totalResults} onClearAll={clearAll} />
          <DataTable
            columns={columns}
            rows={list.results}
            loading={loadings.getInquiries}
            sort={sort}
            onSortChange={(s) => setFilters({ sort: s }, { resetPage: false })}
            onRowClick={(q) => navigate(`/inquiries/${inboxKey}/${q.id}`)}
            rowClassName={(q) => (['resolved', 'closed', 'spam'].includes(q.status) ? '[&_td]:opacity-75' : undefined)}
            empty={
              chips.length ? (
                <EmptyState icon={SearchX} title="No inquiries match" description="Try another search or clear the filters." action={<Button variant="secondary" onClick={clearAll}>Clear filters</Button>} compact />
              ) : (
                <EmptyState
                  icon={Inbox}
                  title={view.key === 'mine' ? 'Nothing assigned to you here' : view.key === 'unassigned' ? 'Every inquiry has an owner' : view.key === 'followup' ? 'No follow-ups due' : 'No inquiries here'}
                  description={inbox?.receivesEmail ? 'Emails sent to the shared inbox arrive here automatically.' : inbox?.isPublic ? 'Website contact form messages for this topic arrive here automatically.' : 'Log calls and messages with New inquiry.'}
                  action={canCreate && <Button variant="accent" icon={Plus} onClick={() => setCreating(true)}>Log an inquiry</Button>}
                />
              )
            }
          />
          <div className="border-t border-line">
            <Pagination {...list} pageSizes={[25, 50, 100]} onPageChange={(page) => setFilters({ page }, { resetPage: false })} onLimitChange={(limit) => setFilters({ limit })} />
          </div>
        </Card>
      </div>

      <NewInquiryDrawer
        open={creating}
        defaultInbox={inboxKey}
        onClose={() => setCreating(false)}
        onCreated={(q) => {
          dispatch(getInboxesAsyncThunk());
          navigate(`/inquiries/${q.inbox.key}/${q.id}`);
        }}
      />
      <InboxSettingsDrawer open={editing} inbox={inbox} onClose={() => setEditing(false)} />
    </div>
  );
}
