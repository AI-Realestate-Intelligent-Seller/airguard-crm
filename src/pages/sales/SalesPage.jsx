import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { AlarmClock, CircleDollarSign, Globe, Percent, Plus, SearchX, TrendingUp, Trophy } from 'lucide-react';
import { Button, Card, DataTable, EmptyState, Kbd, PageHeader, Pagination, SearchInput, SegmentedControl, Select, StatCard, Tooltip } from '@/components/ui';
import { FilterChips, OptionBadge, PersonCell, brandDot, personName } from '@/components/records';
import { getBoardAsyncThunk, getDealStatsAsyncThunk, getDealsAsyncThunk, moveOnBoard, setDealStageAsyncThunk } from '@/redux/pagesSlices/dealSlice';
import { usePermission } from '@/hooks/usePermission';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useHotkey } from '@/hooks/useHotkey';
import { optionLabel, useOptions } from '@/hooks/useOptions';
import { useStaff } from '@/hooks/useStaff';
import { FollowUpText } from '@/pages/inquiries/components/FollowUp';
import { formatDate, relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import { money, shortMoney } from './salesUtils';
import DealBoard from './components/DealBoard';
import LostDialog from './components/LostDialog';
import NewDealDrawer from './components/NewDealDrawer';

/** Owner filter needs the staff list only for people who see everyone's deals. */
const OWNERS_PERMISSION = 'sales:update';

const DEFAULTS = { view: 'board', status: 'open', q: '', brand: '', owner: '', source: '', overdue: '', sort: '', page: '1', limit: '25' };
const STATUS_TABS = [
  { value: 'open', label: 'Open' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
  { value: 'all', label: 'All' },
];

export default function SalesPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { list, board, stats, loadings } = useSelector((s) => s.deals);
  const brands = useOptions('brands');
  const stages = useOptions('dealStages');
  const sources = useOptions('dealSources');
  const lostReasons = useOptions('dealLostReasons');
  const { staff } = useStaff(usePermission('sales:assign') ? OWNERS_PERMISSION : null);
  const canCreate = usePermission('sales:create');
  const canMove = usePermission('sales:update');
  const seesAll = usePermission('sales:assign');

  const [filters, setFilters] = useUrlFilters(DEFAULTS);
  const [search, setSearch] = useState(filters.q);
  const debouncedSearch = useDebouncedValue(search, 300);
  const [creating, setCreating] = useState(false);
  const [losing, setLosing] = useState(null);
  const searchRef = useRef(null);
  const isBoard = filters.view === 'board';
  const sort = filters.sort || (filters.status === 'won' || filters.status === 'lost' ? 'closedAt:desc' : 'updatedAt:desc');

  useHotkey('/', () => searchRef.current?.focus());
  useHotkey('n', () => canCreate && setCreating(true));

  useEffect(() => {
    if (debouncedSearch !== filters.q) setFilters({ q: debouncedSearch });
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const shared = useMemo(
    () => ({
      ...(filters.q && { search: filters.q }),
      ...(filters.brand && { brand: filters.brand }),
      ...(filters.owner && { ownerId: filters.owner }),
      ...(filters.source && { source: filters.source }),
      ...(filters.overdue && { overdue: true }),
    }),
    [filters.q, filters.brand, filters.owner, filters.source, filters.overdue]
  );

  const load = useCallback(() => {
    if (isBoard) dispatch(getBoardAsyncThunk(shared));
    else
      dispatch(
        getDealsAsyncThunk({
          ...shared,
          page: Number(filters.page),
          limit: Number(filters.limit),
          sortBy: sort,
          ...(filters.status !== 'all' && { status: filters.status }),
        })
      );
    dispatch(getDealStatsAsyncThunk());
  }, [dispatch, isBoard, shared, filters.page, filters.limit, filters.status, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const move = async (deal, stage) => {
    if (stage === 'lost') return setLosing(deal);
    dispatch(moveOnBoard({ id: deal.id, stage }));
    const r = await dispatch(setDealStageAsyncThunk({ id: deal.id, stage, label: optionLabel(stages, stage) }));
    if (r.error) dispatch(moveOnBoard({ id: deal.id, stage: deal.stage }));
    dispatch(getDealStatsAsyncThunk());
    return r;
  };

  const confirmLost = async (body) => {
    const r = await dispatch(setDealStageAsyncThunk({ id: losing.id, stage: 'lost', ...body }));
    if (!r.error) {
      setLosing(null);
      dispatch(getDealStatsAsyncThunk());
      if (!isBoard) load();
    }
  };

  const ownerLabel = filters.owner === 'me' ? 'My deals' : filters.owner === 'unassigned' ? 'Unassigned' : staff.find((u) => u.id === filters.owner)?.fullName || 'One owner';
  const chips = [
    filters.q && { key: 'q', label: `“${filters.q}”`, clear: () => { setSearch(''); setFilters({ q: '' }); } },
    filters.brand && { key: 'b', label: optionLabel(brands, filters.brand), clear: () => setFilters({ brand: '' }) },
    filters.owner && { key: 'o', label: ownerLabel, clear: () => setFilters({ owner: '' }) },
    filters.source && { key: 's', label: `Via ${optionLabel(sources, filters.source).toLowerCase()}`, clear: () => setFilters({ source: '' }) },
    filters.overdue && { key: 'd', label: 'Follow-up overdue', clear: () => setFilters({ overdue: '' }) },
  ].filter(Boolean);
  const clearAll = () => {
    setSearch('');
    setFilters({ q: '', brand: '', owner: '', source: '', overdue: '' });
  };

  const columns = [
    {
      key: 'number',
      header: 'Deal',
      sortable: true,
      cell: (d) => (
        <div className="min-w-0 max-w-[320px]">
          <p className="flex min-w-0 items-center gap-1.5">
            {d.brand && <span className={cn('size-1.5 shrink-0 rounded-full', brandDot(d.brand))} aria-hidden />}
            <span className="truncate font-semibold text-ink">{d.title}</span>
            {d.wonOnline && (
              <Tooltip content="Bought on the website">
                <Globe className="size-3.5 shrink-0 text-navy-400" aria-label="Website sale" />
              </Tooltip>
            )}
          </p>
          <p className="truncate text-[12.5px] text-muted">
            <span className="tabular">{d.reference}</span> · {[personName(d.contact), d.contact?.organization?.name].filter(Boolean).join(' · ')}
            {d.contacts?.length > 1 && ` +${d.contacts.length - 1} more`}
          </p>
        </div>
      ),
    },
    { key: 'stage', header: 'Stage', cell: (d) => <OptionBadge list="dealStages" value={d.stage} /> },
    {
      key: 'value',
      header: 'Value',
      sortable: true,
      align: 'right',
      cell: (d) => <span className="font-semibold whitespace-nowrap text-ink tabular">{money(d.value, d.currency)}</span>,
    },
    { key: 'owner', header: 'Owner', cell: (d) => <PersonCell person={d.owner} empty={d.wonOnline ? 'Website' : 'Unassigned'} /> },
    {
      key: 'next',
      header: 'Next step',
      cell: (d) =>
        d.isOpen ? (
          <div className="min-w-0 max-w-[220px]">
            <p className="truncate text-[13px] text-ink">{d.nextStep || <span className="text-subtle">None set</span>}</p>
            {d.nextStepAt && <FollowUpText value={d.nextStepAt} className="text-[12px]" />}
          </div>
        ) : d.stage === 'lost' ? (
          <span className="text-[13px] text-muted">{d.lostReason ? `Lost · ${optionLabel(lostReasons, d.lostReason)}` : 'Lost'}</span>
        ) : (
          <span className="text-[13px] text-muted">{d.order ? `Order ${d.order.reference}` : 'Won'}</span>
        ),
    },
    {
      key: 'closedAt',
      header: 'Close',
      sortable: true,
      cell: (d) => (
        <span className="text-[13px] whitespace-nowrap text-navy-600 tabular">
          {d.isOpen ? (d.expectedCloseDate ? `Exp. ${formatDate(d.expectedCloseDate)}` : '—') : relativeTime(d.closedAt)}
        </span>
      ),
    },
  ];

  const won = stats?.wonMonth;
  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Workspace' }, { label: 'Sales' }]}
        title="Sales pipeline"
        description={seesAll ? 'Every deal across AirGuard, King Hydrogen and Arcane Herb, from first contact to won or lost.' : 'The deals assigned to you, from first contact to won or lost.'}
        actions={
          canCreate && (
            <Tooltip content={<span className="flex items-center gap-1.5">Shortcut <Kbd className="h-4 border-navy-700 bg-navy-800 text-white shadow-none">N</Kbd></span>}>
              <Button variant="accent" icon={Plus} onClick={() => setCreating(true)}>
                New deal
              </Button>
            </Tooltip>
          )
        }
      />

      <div className="mb-6 grid animate-slide-up grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Open pipeline"
          value={stats ? shortMoney(stats.open.value, stats.currency) : '–'}
          icon={CircleDollarSign}
          accent="navy"
          loading={!stats}
          hint={stats ? `${stats.open.count} open · ${shortMoney(stats.open.weighted, stats.currency)} weighted` : ''}
          onClick={() => setFilters({ view: 'board', status: 'open', overdue: '' })}
          active={isBoard && !filters.overdue}
        />
        <StatCard
          label="Won this month"
          value={won ? shortMoney(won.value, stats.currency) : '–'}
          icon={Trophy}
          accent="emerald"
          loading={!stats}
          hint={won ? `${won.count} ${won.count === 1 ? 'deal' : 'deals'} · ${won.website.count} on the website, ${won.team.count} by the team` : ''}
          onClick={() => setFilters({ view: 'list', status: 'won', overdue: '' })}
          active={!isBoard && filters.status === 'won'}
        />
        <StatCard label="Win rate" value={stats?.winRate === null || stats?.winRate === undefined ? '–' : `${stats.winRate}%`} icon={Percent} accent="mist" loading={!stats} hint="Team deals closed in the last 90 days" />
        <StatCard
          label="Follow-ups overdue"
          value={stats?.overdue ?? '–'}
          icon={AlarmClock}
          accent="accent"
          loading={!stats}
          hint={stats && seesAll && stats.unassigned ? `${stats.unassigned} open ${stats.unassigned === 1 ? 'deal' : 'deals'} unassigned` : 'Next step date has passed'}
          onClick={() => setFilters({ view: 'list', status: 'open', overdue: filters.overdue ? '' : '1' })}
          active={!!filters.overdue}
        />
      </div>

      <Card className="mb-4 animate-slide-up">
        <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center">
          <SegmentedControl
            aria-label="View"
            items={[
              { value: 'board', label: 'Board' },
              { value: 'list', label: 'List' },
            ]}
            value={isBoard ? 'board' : 'list'}
            onChange={(v) => setFilters({ view: v, sort: '' })}
          />
          {!isBoard && <SegmentedControl aria-label="Deal status" size="sm" items={STATUS_TABS} value={filters.status} onChange={(v) => setFilters({ status: v, sort: '' })} />}
          <div className="relative min-w-0 flex-1 lg:max-w-xs">
            <SearchInput ref={searchRef} value={search} onChange={setSearch} placeholder="Deal, customer, practice or DEAL-…" aria-label="Search deals" />
            {!search && <Kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 sm:inline-flex">/</Kbd>}
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
            <Select size="sm" className="w-40" aria-label="Filter by brand" value={filters.brand} onChange={(v) => setFilters({ brand: v })} options={[{ value: '', label: 'All brands' }, ...brands.map((b) => ({ ...b, dot: brandDot(b.value) })), { value: 'none', label: 'No brand yet' }]} />
            {seesAll && (
              <Select
                size="sm"
                className="w-44"
                aria-label="Filter by owner"
                searchable={staff.length > 7}
                value={filters.owner}
                onChange={(v) => setFilters({ owner: v })}
                options={[
                  { value: '', label: 'All owners' },
                  { value: 'me', label: 'My deals' },
                  { value: 'unassigned', label: 'Unassigned' },
                  ...staff.map((u) => ({ value: u.id, label: u.fullName, description: u.role?.name })),
                ]}
              />
            )}
            <Select size="sm" className="w-40" aria-label="Filter by source" value={filters.source} onChange={(v) => setFilters({ source: v })} options={[{ value: '', label: 'Any source' }, ...sources]} />
          </div>
        </div>
        <FilterChips chips={chips} total={isBoard ? board.length : list.totalResults} onClearAll={clearAll} />
      </Card>

      {isBoard ? (
        <div className="animate-slide-up">
          {!board.length && !loadings.getBoard ? (
            <Card>
              {chips.length ? (
                <EmptyState icon={SearchX} title="No open deals match" description="Try another search or clear the filters." action={<Button variant="secondary" onClick={clearAll}>Clear filters</Button>} />
              ) : (
                <EmptyState
                  icon={TrendingUp}
                  title="No open deals"
                  description={seesAll ? 'Website inquiries and demo requests add deals here automatically, or add one yourself.' : 'Deals assigned to you show up here.'}
                  action={canCreate && <Button variant="accent" icon={Plus} onClick={() => setCreating(true)}>New deal</Button>}
                />
              )}
            </Card>
          ) : (
            <DealBoard deals={board} stages={stages} loading={loadings.getBoard} canMove={canMove} onOpen={(d) => navigate(`/sales/${d.id}`)} onMove={move} />
          )}
        </div>
      ) : (
        <Card className="min-w-0 animate-slide-up">
          <DataTable
            columns={columns}
            rows={list.results}
            loading={loadings.getDeals}
            sort={sort}
            onSortChange={(s) => setFilters({ sort: s }, { resetPage: false })}
            onRowClick={(d) => navigate(`/sales/${d.id}`)}
            rowClassName={(d) => (d.stage === 'lost' ? '[&_td]:opacity-70' : d.overdue ? 'bg-danger-50/40' : undefined)}
            empty={
              chips.length ? (
                <EmptyState icon={SearchX} title="No deals match" description="Try another search or clear the filters." action={<Button variant="secondary" onClick={clearAll}>Clear filters</Button>} compact />
              ) : (
                <EmptyState icon={TrendingUp} title="No deals here" description="Won and lost deals stay here for the record." compact />
              )
            }
          />
          <div className="border-t border-line">
            <Pagination {...list} pageSizes={[25, 50, 100]} onPageChange={(page) => setFilters({ page }, { resetPage: false })} onLimitChange={(limit) => setFilters({ limit })} />
          </div>
        </Card>
      )}

      <NewDealDrawer open={creating} onClose={() => setCreating(false)} onCreated={(d) => navigate(`/sales/${d.id}`)} />
      <LostDialog open={!!losing} deal={losing} onClose={() => setLosing(null)} onConfirm={confirmLost} loading={loadings.setDealStage} />
    </div>
  );
}
