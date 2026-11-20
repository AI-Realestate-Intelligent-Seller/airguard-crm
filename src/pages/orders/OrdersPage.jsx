import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Archive, CircleCheck, Clock3, Globe, Inbox, ListTodo, PackageCheck, PackageOpen, Plus, SearchX, ShoppingBag, Truck, UserRound, Wallet } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, Kbd, PageHeader, Pagination, SearchInput, Select, StatCard, Tooltip } from '@/components/ui';
import { FilterChips, OptionBadge, PersonCell, brandDot, personName } from '@/components/records';
import { getOrderStatsAsyncThunk, getOrdersAsyncThunk } from '@/redux/pagesSlices/orderSlice';
import { usePermission } from '@/hooks/usePermission';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useHotkey } from '@/hooks/useHotkey';
import { optionLabel, useOptions } from '@/hooks/useOptions';
import { formatDateTime, relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import { money } from './orderUtils';
import OrderFormDrawer from './components/OrderFormDrawer';

/** Saved views → API filters. */
const VIEWS = [
  { key: 'open', label: 'All open', icon: Inbox, filter: { status: 'open' } },
  { key: 'pending', label: 'To confirm', icon: Clock3, filter: { status: 'pending' }, count: (s) => s.toConfirm },
  { key: 'to_ship', label: 'To ship', icon: PackageOpen, filter: { status: 'to_ship' }, count: (s) => s.toShip },
  { key: 'in_transit', label: 'In transit', icon: Truck, filter: { status: 'in_transit' }, count: (s) => s.inTransit },
  { key: 'delivered', label: 'Delivered', icon: PackageCheck, filter: { status: 'delivered' } },
  { key: 'due', label: 'Payment due', icon: Wallet, filter: { paymentStatus: 'due' }, count: (s) => s.paymentDue, warn: true },
  { key: 'mine', label: 'My open orders', icon: UserRound, filter: { status: 'open', ownerId: 'me' }, count: (s) => s.mine },
  { key: 'closed', label: 'Cancelled', icon: Archive, filter: { status: 'cancelled' } },
  { key: 'all', label: 'All orders', icon: ListTodo, filter: {} },
];

const DEFAULTS = { view: 'open', q: '', brand: '', source: '', payment: '', sort: '', page: '1', limit: '25' };

/** "2 of 5 shipped" bar for open orders. */
function Fulfilment({ order }) {
  const f = order.fulfilment;
  if (!f?.totalUnits || ['pending', 'cancelled'].includes(order.status)) return null;
  const pct = Math.round(((order.status === 'delivered' ? f.deliveredUnits : f.shippedUnits) / f.totalUnits) * 100);
  if (order.status === 'delivered' || pct === 0) return null;
  return (
    <span className="mt-1 flex items-center gap-1.5 text-[11.5px] text-muted">
      <span className="h-1 w-12 overflow-hidden rounded-full bg-mist-200">
        <span className="block h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
      </span>
      {f.shippedUnits}/{f.totalUnits} shipped
    </span>
  );
}

export default function OrdersPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { list, stats, loadings } = useSelector((s) => s.orders);
  const brands = useOptions('brands');
  const sources = useOptions('orderSources');
  const paymentStatuses = useOptions('paymentStatuses');
  const canCreate = usePermission('orders:create');

  const [filters, setFilters] = useUrlFilters(DEFAULTS);
  const [search, setSearch] = useState(filters.q);
  const debouncedSearch = useDebouncedValue(search, 300);
  const [creating, setCreating] = useState(false);
  const searchRef = useRef(null);
  const view = VIEWS.find((v) => v.key === filters.view) || VIEWS[0];
  const sort = filters.sort || 'placedAt:desc';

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
      ...(filters.brand && { brand: filters.brand }),
      ...(filters.source && { source: filters.source }),
      ...(filters.payment && !view.filter.paymentStatus && { paymentStatus: filters.payment }),
    }),
    [filters.page, filters.limit, sort, view, filters.q, filters.brand, filters.source, filters.payment]
  );

  const load = useCallback(() => {
    dispatch(getOrdersAsyncThunk(query));
    dispatch(getOrderStatsAsyncThunk());
  }, [dispatch, query]);

  useEffect(() => {
    load();
  }, [load]);

  const chips = [
    filters.q && { key: 'q', label: `“${filters.q}”`, clear: () => { setSearch(''); setFilters({ q: '' }); } },
    filters.brand && { key: 'b', label: optionLabel(brands, filters.brand), clear: () => setFilters({ brand: '' }) },
    filters.source && { key: 's', label: `Via ${optionLabel(sources, filters.source).toLowerCase()}`, clear: () => setFilters({ source: '' }) },
    filters.payment && { key: 'p', label: optionLabel(paymentStatuses, filters.payment), clear: () => setFilters({ payment: '' }) },
  ].filter(Boolean);
  const clearAll = () => {
    setSearch('');
    setFilters({ q: '', brand: '', source: '', payment: '' });
  };

  const revenue = stats?.revenueMonth?.[0];
  const columns = [
    {
      key: 'number',
      header: 'Order',
      sortable: true,
      cell: (o) => (
        <div className="min-w-0 max-w-[300px]">
          <p className="flex items-center gap-2">
            <span className="font-semibold text-ink tabular">{o.reference}</span>
            {o.source === 'website' && (
              <Tooltip content={o.externalRef ? `Website order #${o.externalRef}` : 'Website order'}>
                <Globe className="size-3.5 text-navy-400" aria-label="Website order" />
              </Tooltip>
            )}
          </p>
          <p className="truncate text-[12.5px] text-muted">{[personName(o.contact), o.contact?.organization?.name].filter(Boolean).join(' · ')}</p>
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Items',
      cell: (o) => {
        const [first, ...rest] = o.items || [];
        return first ? (
          <div className="min-w-0 max-w-[260px]">
            <p className="flex min-w-0 items-center gap-1.5 text-[13px] text-ink">
              {first.brand && <span className={cn('size-1.5 shrink-0 rounded-full', brandDot(first.brand))} />}
              <span className="truncate">
                {first.name} × {first.quantity}
              </span>
            </p>
            {rest.length > 0 && <p className="text-[12px] text-muted">+{rest.length} more</p>}
          </div>
        ) : (
          '—'
        );
      },
    },
    {
      key: 'total',
      header: 'Total',
      sortable: true,
      align: 'right',
      cell: (o) => (
        <div className="text-right">
          <p className="font-semibold whitespace-nowrap text-ink tabular">{money(o.total, o.currency)}</p>
          {o.paymentStatus !== 'paid' && (
            <p className={cn('text-[11.5px]', o.paymentStatus === 'refunded' ? 'text-muted' : 'text-amber-700')}>{o.paymentStatus === 'partially_paid' ? `${money(o.balanceDue, o.currency)} due` : optionLabel(paymentStatuses, o.paymentStatus)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (o) => (
        <div>
          <OptionBadge list="orderStatuses" value={o.status} />
          <Fulfilment order={o} />
        </div>
      ),
    },
    { key: 'owner', header: 'Owner', cell: (o) => <PersonCell person={o.owner} empty="—" /> },
    {
      key: 'placedAt',
      header: 'Placed',
      sortable: true,
      cell: (o) => (
        <Tooltip content={formatDateTime(o.placedAt)}>
          <span className="text-[13px] whitespace-nowrap text-navy-600 tabular">{relativeTime(o.placedAt)}</span>
        </Tooltip>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Workspace' }, { label: 'Orders' }]}
        title="Orders & deliveries"
        description={
          revenue ? (
            <span>
              Sales this month: <span className="font-semibold text-ink">{money(revenue.total, revenue.currency)}</span> across {revenue.count} {revenue.count === 1 ? 'order' : 'orders'}
              {stats.revenueMonth.length > 1 && ` (+ ${stats.revenueMonth.slice(1).map((r) => money(r.total, r.currency)).join(', ')})`}
            </span>
          ) : (
            'Every sale, what was bought, and where it is on its way to the customer.'
          )
        }
        actions={
          canCreate && (
            <Tooltip content={<span className="flex items-center gap-1.5">Shortcut <Kbd className="h-4 border-navy-700 bg-navy-800 text-white shadow-none">N</Kbd></span>}>
              <Button variant="accent" icon={Plus} onClick={() => setCreating(true)}>
                New order
              </Button>
            </Tooltip>
          )
        }
      />

      <div className="mb-6 grid animate-slide-up grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="To confirm" value={stats?.toConfirm ?? '–'} icon={Clock3} accent="accent" loading={!stats} hint="Pending orders" onClick={() => setFilters({ view: 'pending' })} active={filters.view === 'pending'} />
        <StatCard label="To ship" value={stats?.toShip ?? '–'} icon={PackageOpen} accent="navy" loading={!stats} hint="Confirmed, not all shipped" onClick={() => setFilters({ view: 'to_ship' })} active={filters.view === 'to_ship'} />
        <StatCard label="In transit" value={stats?.inTransit ?? '–'} icon={Truck} accent="mist" loading={!stats} hint="With a courier now" onClick={() => setFilters({ view: 'in_transit' })} active={filters.view === 'in_transit'} />
        <StatCard label="Delivered" value={stats?.deliveredMonth ?? '–'} icon={CircleCheck} accent="emerald" loading={!stats} hint="Last 30 days" onClick={() => setFilters({ view: 'delivered' })} active={filters.view === 'delivered'} />
      </div>

      <div className="grid animate-slide-up gap-5 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Order views" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:sticky lg:top-20 lg:mx-0 lg:block lg:space-y-0.5 lg:self-start lg:px-0 lg:pb-0">
          <p className="mb-2 hidden px-2.5 text-[10.5px] font-semibold tracking-[0.12em] text-navy-500 uppercase lg:block">Views</p>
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
                  <span className={cn('rounded-full px-1.5 py-px text-[11px] tabular', active ? 'bg-white/15 text-white' : v.warn ? 'bg-amber-100 text-amber-900' : 'bg-mist-200 text-navy-700')}>{count}</span>
                )}
              </button>
            );
          })}
        </nav>

        <Card className="min-w-0">
          <div className="flex flex-col gap-3 border-b border-line bg-surface-muted/60 px-5 py-3 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1 lg:max-w-xs">
              <SearchInput ref={searchRef} value={search} onChange={setSearch} placeholder="Customer, product, tracking or ORD-…" aria-label="Search orders" />
              {!search && <Kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 sm:inline-flex">/</Kbd>}
            </div>
            <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
              <Select size="sm" className="w-40" aria-label="Filter by brand" value={filters.brand} onChange={(v) => setFilters({ brand: v })} options={[{ value: '', label: 'All brands' }, ...brands.map((b) => ({ ...b, dot: brandDot(b.value) }))]} />
              <Select size="sm" className="w-40" aria-label="Filter by source" value={filters.source} onChange={(v) => setFilters({ source: v })} options={[{ value: '', label: 'Any source' }, ...sources]} />
              {!view.filter.paymentStatus && (
                <Select size="sm" className="w-36" aria-label="Filter by payment" value={filters.payment} onChange={(v) => setFilters({ payment: v })} options={[{ value: '', label: 'Any payment' }, ...paymentStatuses]} />
              )}
            </div>
          </div>
          <FilterChips chips={chips} total={list.totalResults} onClearAll={clearAll} />
          <DataTable
            columns={columns}
            rows={list.results}
            loading={loadings.getOrders}
            sort={sort}
            onSortChange={(s) => setFilters({ sort: s }, { resetPage: false })}
            onRowClick={(o) => navigate(`/orders/${o.id}`)}
            rowClassName={(o) => (['cancelled', 'returned'].includes(o.status) ? '[&_td]:opacity-70' : undefined)}
            empty={
              chips.length ? (
                <EmptyState icon={SearchX} title="No orders match" description="Try another search or clear the filters." action={<Button variant="secondary" onClick={clearAll}>Clear filters</Button>} compact />
              ) : (
                <EmptyState
                  icon={ShoppingBag}
                  title={view.key === 'open' ? 'No open orders' : 'No orders here'}
                  description="Record a sale here, or turn an inquiry or demo into an order. Website store purchases arrive automatically."
                  action={canCreate && <Button variant="accent" icon={Plus} onClick={() => setCreating(true)}>New order</Button>}
                />
              )
            }
          />
          <div className="border-t border-line">
            <Pagination {...list} pageSizes={[25, 50, 100]} onPageChange={(page) => setFilters({ page }, { resetPage: false })} onLimitChange={(limit) => setFilters({ limit })} />
          </div>
        </Card>
      </div>

      <OrderFormDrawer open={creating} onClose={() => setCreating(false)} onSaved={(o) => navigate(`/orders/${o.id}`)} />
    </div>
  );
}
