import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { AlarmClock, CheckCheck, Flame, Inbox, LifeBuoy, ListTodo, Plus, SearchX, Timer, UserRound, UserX, Hourglass, Archive } from 'lucide-react';
import { Avatar, Button, Card, DataTable, EmptyState, Kbd, PageHeader, Pagination, SearchInput, Select, StatCard, Tooltip } from '@/components/ui';
import { FilterChips, OptionBadge, PriorityBadge, brandDot } from '@/components/records';
import { getTicketStatsAsyncThunk, getTicketsAsyncThunk } from '@/redux/pagesSlices/supportSlice';
import { usePermission } from '@/hooks/usePermission';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useHotkey } from '@/hooks/useHotkey';
import { optionLabel, useOptions } from '@/hooks/useOptions';
import { formatDateTime, formatResponseTime, relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import NewTicketDrawer from './components/NewTicketDrawer';

/** Saved queue views → API filters. */
const VIEWS = [
  { key: 'mine', label: 'My open tickets', icon: UserRound, filter: { status: 'open', assigneeId: 'me' }, count: (s) => s.mine },
  { key: 'unassigned', label: 'Unassigned', icon: UserX, filter: { status: 'open', assigneeId: 'unassigned' }, count: (s) => s.unassigned },
  { key: 'open', label: 'All open', icon: Inbox, filter: { status: 'open' }, count: (s) => s.open },
  { key: 'urgent', label: 'Urgent & high', icon: Flame, filter: { status: 'open', priority: 'urgent,high' }, sort: 'priority:desc', count: (s) => s.urgent },
  { key: 'pending', label: 'Waiting on customer', icon: Hourglass, filter: { status: 'pending' }, count: (s) => s.byStatus?.pending || 0 },
  { key: 'resolved', label: 'Resolved', icon: CheckCheck, filter: { status: 'resolved' }, count: (s) => s.byStatus?.resolved || 0 },
  { key: 'closed', label: 'Closed', icon: Archive, filter: { status: 'closed' }, count: (s) => s.byStatus?.closed || 0 },
  { key: 'all', label: 'All tickets', icon: ListTodo, filter: {} },
];

const DEFAULTS = { view: 'open', q: '', priority: '', category: '', brand: '', sort: '', page: '1', limit: '25' };

export default function SupportPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { list, stats, loadings } = useSelector((s) => s.support);
  const categories = useOptions('ticketCategories');
  const priorities = useOptions('ticketPriorities');
  const brands = useOptions('brands');
  const canCreate = usePermission('support:create');

  const [filters, setFilters] = useUrlFilters(DEFAULTS);
  const [search, setSearch] = useState(filters.q);
  const debouncedSearch = useDebouncedValue(search, 300);
  const [creating, setCreating] = useState(false);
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
      page: Number(filters.page),
      limit: Number(filters.limit),
      sortBy: sort,
      ...view.filter,
      ...(filters.q && { search: filters.q }),
      ...(filters.priority && { priority: filters.priority }),
      ...(filters.category && { category: filters.category }),
      ...(filters.brand && { brand: filters.brand }),
    }),
    [filters.page, filters.limit, sort, view, filters.q, filters.priority, filters.category, filters.brand]
  );

  const load = useCallback(() => {
    dispatch(getTicketsAsyncThunk(query));
    dispatch(getTicketStatsAsyncThunk());
  }, [dispatch, query]);

  useEffect(() => {
    load();
  }, [load]);


  const chips = [
    filters.q && { key: 'q', label: `“${filters.q}”`, clear: () => { setSearch(''); setFilters({ q: '' }); } },
    filters.priority && { key: 'p', label: `${optionLabel(priorities, filters.priority)} priority`, clear: () => setFilters({ priority: '' }) },
    filters.category && { key: 'c', label: optionLabel(categories, filters.category), clear: () => setFilters({ category: '' }) },
    filters.brand && { key: 'b', label: optionLabel(brands, filters.brand), clear: () => setFilters({ brand: '' }) },
  ].filter(Boolean);
  const clearAll = () => {
    setSearch('');
    setFilters({ q: '', priority: '', category: '', brand: '' });
  };

  const columns = [
    { key: 'priority', header: 'Priority', sortable: true, className: 'w-24', cell: (t) => <PriorityBadge value={t.priority} size="sm" /> },
    {
      key: 'number',
      header: 'Ticket',
      sortable: true,
      cell: (t) => (
        <div className="min-w-0 max-w-[460px]">
          <p className="flex min-w-0 items-center gap-2">
            {t.status === 'new' && <span className="size-2 shrink-0 rounded-full bg-aqua-500" title="New" />}
            <span className={cn('truncate text-ink', t.status === 'new' ? 'font-semibold' : 'font-medium')}>{t.subject}</span>
            {t.brand && <span className={cn('size-1.5 shrink-0 rounded-full', brandDot(t.brand))} title={optionLabel(brands, t.brand)} />}
          </p>
          <p className="truncate text-[12.5px] text-muted">
            <span className="font-medium tabular text-navy-600">{t.reference}</span> · {t.contact ? `${t.contact.firstName} ${t.contact.lastName || ''}` : '—'} · {optionLabel(categories, t.category)}
          </p>
        </div>
      ),
    },
    { key: 'status', header: 'Status', sortable: true, cell: (t) => <OptionBadge list="ticketStatuses" value={t.status} /> },
    {
      key: 'assignee',
      header: 'Assignee',
      cell: (t) =>
        t.assignee ? (
          <Tooltip content={`${t.assignee.firstName} ${t.assignee.lastName || ''}`}>
            <span className="inline-flex items-center gap-2">
              <Avatar user={t.assignee} size="xs" />
              <span className="text-[13px] text-navy-800">{t.assignee.firstName}</span>
            </span>
          </Tooltip>
        ) : (
          <span className="text-[13px] text-subtle italic">—</span>
        ),
    },
    {
      key: 'lastMessageAt',
      header: 'Updated',
      sortable: true,
      cell: (t) => (
        <Tooltip content={formatDateTime(t.lastMessageAt)}>
          <span className="whitespace-nowrap text-[13px] text-navy-600 tabular">{relativeTime(t.lastMessageAt)}</span>
        </Tooltip>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Workspace' }, { label: 'Customer support' }]}
        title="Customer support"
        description="Every support request in one queue, with the full conversation behind each ticket."
        actions={
          canCreate && (
            <Tooltip content={<span className="flex items-center gap-1.5">Shortcut <Kbd className="h-4 border-navy-700 bg-navy-800 text-white shadow-none">N</Kbd></span>}>
              <Button variant="accent" icon={Plus} onClick={() => setCreating(true)}>
                New ticket
              </Button>
            </Tooltip>
          )
        }
      />

      <div className="mb-6 grid animate-slide-up grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Open tickets" value={stats?.open ?? '–'} icon={Inbox} accent="navy" loading={!stats} hint={stats ? `${stats.byStatus?.new || 0} new` : undefined} onClick={() => setFilters({ view: 'open' })} active={filters.view === 'open'} />
        <StatCard label="Unassigned" value={stats?.unassigned ?? '–'} icon={UserX} accent="accent" loading={!stats} hint="Open, no owner" onClick={() => setFilters({ view: 'unassigned' })} active={filters.view === 'unassigned'} />
        <StatCard label="Avg. first response" value={stats ? formatResponseTime(stats.avgFirstResponseMinutes) : '–'} icon={Timer} accent="mist" loading={!stats} hint="Last 30 days" />
        <StatCard label="Resolved this week" value={stats?.resolvedWeek ?? '–'} icon={CheckCheck} accent="emerald" loading={!stats} hint="Last 7 days" onClick={() => setFilters({ view: 'resolved' })} active={filters.view === 'resolved'} />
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
                  <span className={cn('rounded-full px-1.5 py-px text-[11px] tabular', active ? 'bg-white/15 text-white' : v.key === 'urgent' ? 'bg-danger-100 text-danger-800' : 'bg-mist-200 text-navy-700')}>{count}</span>
                )}
              </button>
            );
          })}
        </nav>

        <Card className="min-w-0">
          <div className="flex flex-col gap-3 border-b border-line bg-surface-muted/60 px-5 py-3 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1 lg:max-w-xs">
              <SearchInput ref={searchRef} value={search} onChange={setSearch} placeholder="Search subject, customer or TCK-…" aria-label="Search tickets" />
              {!search && <Kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 sm:inline-flex">/</Kbd>}
            </div>
            <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
              <Select size="sm" className="w-36" aria-label="Filter by priority" value={filters.priority} onChange={(v) => setFilters({ priority: v })} options={[{ value: '', label: 'Any priority' }, ...priorities]} />
              <Select size="sm" className="w-44" aria-label="Filter by topic" value={filters.category} onChange={(v) => setFilters({ category: v })} options={[{ value: '', label: 'All topics' }, ...categories]} />
              <Select size="sm" className="w-40" aria-label="Filter by brand" value={filters.brand} onChange={(v) => setFilters({ brand: v })} options={[{ value: '', label: 'All brands' }, ...brands.map((b) => ({ ...b, dot: brandDot(b.value) }))]} />
            </div>
          </div>
          <FilterChips chips={chips} total={list.totalResults} onClearAll={clearAll} />
          <DataTable
            columns={columns}
            rows={list.results}
            loading={loadings.getTickets}
            sort={sort}
            onSortChange={(s) => setFilters({ sort: s }, { resetPage: false })}
            onRowClick={(t) => navigate(`/support/${t.id}`)}
            rowClassName={(t) => (['resolved', 'closed'].includes(t.status) ? '[&_td]:opacity-75' : undefined)}
            empty={
              chips.length ? (
                <EmptyState icon={SearchX} title="No tickets match" description="Try another search or clear the filters." action={<Button variant="secondary" onClick={clearAll}>Clear filters</Button>} compact />
              ) : (
                <EmptyState
                  icon={view.key === 'mine' || view.key === 'unassigned' ? AlarmClock : LifeBuoy}
                  title={view.key === 'mine' ? 'Nothing assigned to you' : view.key === 'unassigned' ? 'Every ticket has an owner' : 'No tickets here'}
                  description="Tickets from the website's support form arrive here automatically."
                  action={canCreate && <Button variant="accent" icon={Plus} onClick={() => setCreating(true)}>Log a ticket</Button>}
                />
              )
            }
          />
          <div className="border-t border-line">
            <Pagination {...list} pageSizes={[25, 50, 100]} onPageChange={(page) => setFilters({ page }, { resetPage: false })} onLimitChange={(limit) => setFilters({ limit })} />
          </div>
        </Card>
      </div>

      <NewTicketDrawer open={creating} onClose={() => setCreating(false)} onCreated={(t) => navigate(`/support/${t.id}`)} />
    </div>
  );
}
