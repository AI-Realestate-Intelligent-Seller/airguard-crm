import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CalendarCheck2, CalendarClock, CalendarDays, CalendarPlus, Inbox, List, MoreHorizontal, Presentation, SearchX, UserX } from 'lucide-react';
import { Button, Card, DataTable, Dropdown, EmptyState, IconButton, Kbd, PageHeader, Pagination, SearchInput, SegmentedControl, Select, StatCard, Tooltip } from '@/components/ui';
import { BrandBadge, FilterChips, OptionBadge, PersonCell, StaffSelect, brandDot, personName } from '@/components/records';
import { getBookingStatsAsyncThunk, getBookingsAsyncThunk } from '@/redux/pagesSlices/bookingSlice';
import { usePermission } from '@/hooks/usePermission';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useHotkey } from '@/hooks/useHotkey';
import { optionLabel, useOptions } from '@/hooks/useOptions';
import { useStaff } from '@/hooks/useStaff';
import { formatDate, formatSlot, relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import BookingDrawer from './components/BookingDrawer';
import NewBookingDrawer from './components/NewBookingDrawer';
import WeekAgenda, { startOfWeek } from './components/WeekAgenda';
import { useBookingActions } from './components/useBookingActions';

const DEFAULTS = { view: 'list', q: '', status: 'open', owner: '', brand: '', sort: 'createdAt:desc', page: '1', limit: '10', booking: '', week: '' };

export default function DemosPage() {
  const dispatch = useDispatch();
  const { list, stats, loadings } = useSelector((s) => s.bookings);
  const me = useSelector((s) => s.auth.user);
  const brands = useOptions('brands');
  const statuses = useOptions('bookingStatuses');
  const types = useOptions('bookingTypes');
  const { staff } = useStaff('demos:read');
  const canCreate = usePermission('demos:create');

  const [filters, setFilters] = useUrlFilters(DEFAULTS);
  const [search, setSearch] = useState(filters.q);
  const debouncedSearch = useDebouncedValue(search, 300);
  const [creating, setCreating] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const searchRef = useRef(null);

  useHotkey('/', () => searchRef.current?.focus());
  useHotkey('n', () => canCreate && setCreating(true));

  useEffect(() => {
    if (debouncedSearch !== filters.q) setFilters({ q: debouncedSearch });
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const query = useMemo(
    () => ({
      page: Number(filters.page),
      limit: Number(filters.limit),
      sortBy: filters.sort,
      ...(filters.q && { search: filters.q }),
      ...(filters.status && filters.status !== 'all' && { status: filters.status }),
      ...(filters.owner && { ownerId: filters.owner }),
      ...(filters.brand && { brand: filters.brand }),
    }),
    [filters.page, filters.limit, filters.sort, filters.q, filters.status, filters.owner, filters.brand]
  );

  const load = useCallback(() => {
    if (filters.view === 'list') dispatch(getBookingsAsyncThunk(query));
    dispatch(getBookingStatsAsyncThunk());
  }, [dispatch, query, filters.view]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = () => {
    load();
    setRefreshKey((k) => k + 1);
  };

  const openBooking = (b) => setFilters({ booking: b.id }, { resetPage: false });
  const actions = useBookingActions({
    onChanged: refresh,
    onDeleted: () => setFilters({ booking: '' }, { resetPage: false }),
    onView: openBooking,
  });

  const week = filters.week ? startOfWeek(new Date(`${filters.week}T00:00:00`)) : startOfWeek();
  const weekKey = week.toISOString();
  const stableWeek = useMemo(() => new Date(weekKey), [weekKey]);
  const setWeek = (d) => {
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setFilters({ week: iso === toIso(startOfWeek()) ? '' : iso }, { resetPage: false });
  };

  const ownerLabel = (id) => (id === 'me' ? 'My demos' : id === 'unassigned' ? 'Unassigned' : staff.find((u) => u.id === id)?.fullName || 'Owner');
  const chips = [
    filters.q && { key: 'q', label: `“${filters.q}”`, clear: () => { setSearch(''); setFilters({ q: '' }); } },
    filters.owner && { key: 'owner', label: ownerLabel(filters.owner), clear: () => setFilters({ owner: '' }) },
    filters.brand && { key: 'brand', label: optionLabel(brands, filters.brand), clear: () => setFilters({ brand: '' }) },
  ].filter(Boolean);
  const clearAll = () => {
    setSearch('');
    setFilters({ q: '', owner: '', brand: '' });
  };

  const counts = stats?.byStatus || {};
  const statusItems = [
    { value: 'open', label: 'Open', count: (counts.requested || 0) + (counts.scheduled || 0) },
    { value: 'requested', label: 'Requested', count: counts.requested || 0 },
    { value: 'scheduled', label: 'Scheduled', count: counts.scheduled || 0 },
    { value: 'completed', label: 'Completed', count: counts.completed || 0 },
    { value: 'all', label: 'All' },
  ];

  const columns = [
    {
      key: 'number',
      header: 'Demo',
      sortable: true,
      cell: (b) => (
        <div className="flex min-w-0 items-center gap-3">
          <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold tracking-tight tabular', b.status === 'requested' ? 'bg-aqua-50 text-aqua-700' : 'bg-mist-200 text-navy-700')}>
            {String(b.number).padStart(2, '0')}
          </span>
          <div className="min-w-0">
            <p className="flex min-w-0 items-center gap-1.5">
              <span className="truncate font-semibold text-ink">{b.contact ? `${b.contact.firstName} ${b.contact.lastName || ''}` : '—'}</span>
              {b.members?.length > 1 && (
                <span className="shrink-0 rounded-full bg-mist-200 px-1.5 py-px text-[11px] font-medium text-navy-700" title={b.members.map((m) => personName(m.contact || m.user || m.guest)).join(', ')}>
                  +{b.members.length - 1}
                </span>
              )}
            </p>
            <p className="truncate text-[12.5px] text-muted">{b.contact?.organization?.name || b.contact?.email || b.reference}</p>
          </div>
        </div>
      ),
    },
    { key: 'brand', header: 'Product', cell: (b) => <BrandBadge value={b.brand} product={b.productName} className="max-w-[220px]" /> },
    {
      key: 'scheduledAt',
      header: 'When',
      sortable: true,
      cell: (b) =>
        b.scheduledAt ? (
          <Tooltip content={relativeTime(b.scheduledAt)}>
            <div className="min-w-0">
              <p className="whitespace-nowrap text-ink tabular">{formatSlot(b.scheduledAt)}</p>
              <p className="text-[12.5px] text-muted">{optionLabel(types, b.type)}</p>
            </div>
          </Tooltip>
        ) : (
          <div className="min-w-0">
            <p className="text-aqua-700">Not scheduled</p>
            <p className="truncate text-[12.5px] text-muted">{[b.preferredDate && formatDate(b.preferredDate), b.preferredTime].filter(Boolean).join(' · ') || optionLabel(types, b.type)}</p>
          </div>
        ),
    },
    { key: 'owner', header: 'Owner', cell: (b) => <PersonCell person={b.owner} size="xs" /> },
    { key: 'status', header: 'Status', sortable: true, cell: (b) => <OptionBadge list="bookingStatuses" value={b.status} /> },
    { key: 'createdAt', header: 'Received', sortable: true, cell: (b) => <span className="whitespace-nowrap text-navy-600 tabular">{relativeTime(b.createdAt)}</span> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      className: 'w-14',
      cell: (b) => {
        const items = actions.menuItems(b);
        return items.length ? (
          <Dropdown label={`Actions for ${b.reference}`} trigger={<IconButton icon={MoreHorizontal} label={`Actions for ${b.reference}`} size="sm" />}>
            {items}
          </Dropdown>
        ) : null;
      },
    },
  ];

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Workspace' }, { label: 'Demo bookings' }]}
        title="Demo bookings"
        description="Product demo requests from the website and the phone, from first request to outcome."
        actions={
          canCreate && (
            <Tooltip content={<span className="flex items-center gap-1.5">Shortcut <Kbd className="h-4 border-navy-700 bg-navy-800 text-white shadow-none">N</Kbd></span>}>
              <Button variant="accent" icon={CalendarPlus} onClick={() => setCreating(true)}>
                New demo
              </Button>
            </Tooltip>
          )
        }
      />

      <div className="mb-6 grid animate-slide-up grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Awaiting scheduling"
          value={stats?.awaiting ?? '–'}
          icon={Inbox}
          accent="accent"
          loading={!stats}
          hint="Requests with no time yet"
          onClick={() => setFilters({ view: 'list', status: 'requested' })}
          active={filters.view === 'list' && filters.status === 'requested'}
        />
        <StatCard
          label="Next 7 days"
          value={stats?.upcoming ?? '–'}
          icon={CalendarClock}
          accent="navy"
          loading={!stats}
          hint={stats ? `${stats.today} today` : undefined}
          onClick={() => setFilters({ view: 'week', week: '' }, { resetPage: false })}
          active={filters.view === 'week'}
        />
        <StatCard label="Completed" value={stats?.completedMonth ?? '–'} icon={CalendarCheck2} accent="emerald" loading={!stats} hint="Last 30 days" />
        <StatCard label="No-show rate" value={stats ? (stats.noShowRate === null ? '—' : `${stats.noShowRate}%`) : '–'} icon={UserX} accent="mist" loading={!stats} hint="Last 90 days" />
      </div>

      <Card className="animate-slide-up">
        <div className="flex flex-col gap-3 border-b border-line bg-surface-muted/60 px-5 py-3 xl:flex-row xl:items-center">
          <SegmentedControl
            size="sm"
            aria-label="View"
            value={filters.view}
            onChange={(v) => setFilters({ view: v }, { resetPage: false })}
            items={[
              { value: 'list', label: <span className="flex items-center gap-1.5"><List className="size-3.5" />List</span> },
              { value: 'week', label: <span className="flex items-center gap-1.5"><CalendarDays className="size-3.5" />Week</span> },
            ]}
          />
          {filters.view === 'list' && (
            <div className="relative min-w-0 flex-1 xl:max-w-xs">
              <SearchInput ref={searchRef} value={search} onChange={setSearch} placeholder="Search customer, clinic or DEM-…" aria-label="Search demos" />
              {!search && <Kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 sm:inline-flex">/</Kbd>}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
            <Select
              size="sm"
              className="w-44"
              aria-label="Filter by owner"
              value={filters.owner}
              onChange={(v) => setFilters({ owner: v })}
              searchable={staff.length > 7}
              options={[
                { value: '', label: 'Any owner' },
                { value: 'me', label: 'My demos', description: me?.email },
                { value: 'unassigned', label: 'Unassigned' },
                ...staff.filter((u) => u.id !== me?.id).map((u) => ({ value: u.id, label: u.fullName })),
              ]}
            />
            {filters.view === 'list' && (
              <Select
                size="sm"
                className="w-40"
                aria-label="Filter by brand"
                value={filters.brand}
                onChange={(v) => setFilters({ brand: v })}
                options={[{ value: '', label: 'All brands' }, ...brands.map((b) => ({ ...b, dot: brandDot(b.value) }))]}
              />
            )}
          </div>
        </div>

        {filters.view === 'week' ? (
          <WeekAgenda week={stableWeek} onWeekChange={setWeek} ownerId={filters.owner} onOpen={openBooking} refreshKey={refreshKey} />
        ) : (
          <>
            <div className="border-b border-line px-5 py-2.5">
              <SegmentedControl size="sm" aria-label="Status" value={filters.status} onChange={(v) => setFilters({ status: v })} items={statusItems} />
            </div>
            <FilterChips chips={chips} total={list.totalResults} onClearAll={clearAll} />
            <DataTable
              columns={columns}
              rows={list.results}
              loading={loadings.getBookings}
              sort={filters.sort}
              onSortChange={(sort) => setFilters({ sort }, { resetPage: false })}
              onRowClick={openBooking}
              rowClassName={(b) => (['cancelled', 'no_show'].includes(b.status) ? '[&_td]:opacity-70' : undefined)}
              empty={
                chips.length ? (
                  <EmptyState icon={SearchX} title="No demos match these filters" description="Try another search or clear the filters." action={<Button variant="secondary" onClick={clearAll}>Clear filters</Button>} compact />
                ) : (
                  <EmptyState
                    icon={Presentation}
                    title={filters.status === 'requested' ? 'No requests waiting' : `No ${statuses.find((s) => s.value === filters.status)?.label.toLowerCase() || ''} demos`}
                    description="Requests from the website's “Book a demo” form show up here automatically."
                    action={canCreate && <Button variant="accent" icon={CalendarPlus} onClick={() => setCreating(true)}>Log a demo request</Button>}
                  />
                )
              }
            />
            <div className="border-t border-line">
              <Pagination {...list} onPageChange={(page) => setFilters({ page }, { resetPage: false })} onLimitChange={(limit) => setFilters({ limit })} />
            </div>
          </>
        )}
      </Card>

      <NewBookingDrawer open={creating} onClose={() => setCreating(false)} onCreated={(b) => { refresh(); openBooking(b); }} />
      <BookingDrawer bookingId={filters.booking || null} onClose={() => setFilters({ booking: '' }, { resetPage: false })} actions={actions} />
      {actions.dialogs}
    </div>
  );
}

const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
