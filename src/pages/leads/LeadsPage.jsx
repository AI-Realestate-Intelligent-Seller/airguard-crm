import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { FileUp, Megaphone, MessageCircle, MoreHorizontal, Plus, SearchX, Send, ThumbsUp, Trash2, TrendingUp } from 'lucide-react';
import { ApiRequests } from '@/service/ApiRequests';
import { getErrorMessage } from '@/helpers/apiError';
import { toast } from 'sonner';
import { Button, Card, ConfirmDialog, DataTable, Dropdown, SelectionBar, DropdownItem, EmptyState, IconButton, Kbd, PageHeader, Pagination, SearchInput, SegmentedControl, Select, Tooltip } from '@/components/ui';
import { FilterChips, OptionBadge, PersonCell, brandDot, personName } from '@/components/records';
import { convertLeadAsyncThunk, getLeadStatsAsyncThunk, getLeadsAsyncThunk, updateLeadAsyncThunk } from '@/redux/pagesSlices/leadSlice';
import { usePermission } from '@/hooks/usePermission';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useHotkey } from '@/hooks/useHotkey';
import { optionLabel, useOptions } from '@/hooks/useOptions';
import { formatDateTime, relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import LeadDrawer from './components/LeadDrawer';
import ImportLeadsDialog from './components/ImportLeadsDialog';
import ConvertLeadDialog from './components/ConvertLeadDialog';

const OPEN = ['new', 'contacted', 'qualified'];

const DEFAULTS = { status: 'open', q: '', brand: '', source: '', owner: '', lead: '', page: '1', limit: '25' };

/** Marketing leads: people interested but not ready for sales. "Send to sales" turns one into a deal. */
export default function LeadsPage() {
  const dispatch = useDispatch();
  const { list, stats, loadings } = useSelector((s) => s.leads);
  const brands = useOptions('brands');
  const sources = useOptions('leadSources');
  const statuses = useOptions('leadStatuses');
  const canCreate = usePermission('leads:create');

  const [filters, setFilters] = useUrlFilters(DEFAULTS);
  const [search, setSearch] = useState(filters.q);
  const debouncedSearch = useDebouncedValue(search, 300);
  const searchRef = useRef(null);
  const [importing, setImporting] = useState(false);
  const [sending, setSending] = useState(null); // lead being sent to sales
  const canEdit = usePermission('leads:update');
  const canSeeDeals = usePermission('sales:read');
  const canDelete = usePermission('leads:delete');
  const [selected, setSelected] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useHotkey('/', () => searchRef.current?.focus());
  useHotkey('n', () => canCreate && setFilters({ lead: 'new' }, { resetPage: false }));

  useEffect(() => {
    if (debouncedSearch !== filters.q) setFilters({ q: debouncedSearch });
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const query = useMemo(
    () => ({
      page: Number(filters.page),
      limit: Number(filters.limit),
      ...(filters.status !== 'all' && { status: filters.status }),
      ...(filters.q && { search: filters.q }),
      ...(filters.brand && { brand: filters.brand }),
      ...(filters.source && { source: filters.source }),
      ...(filters.owner && { ownerId: filters.owner }),
    }),
    [filters.page, filters.limit, filters.status, filters.q, filters.brand, filters.source, filters.owner]
  );

  const load = useCallback(() => {
    setSelected([]); // a new page / filter starts with nothing selected
    dispatch(getLeadsAsyncThunk(query));
    dispatch(getLeadStatsAsyncThunk());
  }, [dispatch, query]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = stats?.byStatus || {};
  const tabs = [
    { value: 'open', label: 'Open', count: stats?.open },
    ...statuses.filter((s) => s.value !== 'new').map((s) => ({ value: s.value, label: s.label, count: counts[s.value] || 0 })),
    { value: 'all', label: 'All' },
  ];

  const chips = [
    filters.q && { key: 'q', label: `“${filters.q}”`, clear: () => { setSearch(''); setFilters({ q: '' }); } },
    filters.brand && { key: 'b', label: optionLabel(brands, filters.brand), clear: () => setFilters({ brand: '' }) },
    filters.source && { key: 's', label: `From ${optionLabel(sources, filters.source).toLowerCase()}`, clear: () => setFilters({ source: '' }) },
    filters.owner && { key: 'o', label: filters.owner === 'me' ? 'My leads' : 'Unassigned', clear: () => setFilters({ owner: '' }) },
  ].filter(Boolean);
  const clearAll = () => {
    setSearch('');
    setFilters({ q: '', brand: '', source: '', owner: '' });
  };

  const columns = [
    {
      key: 'person',
      header: 'Lead',
      cell: (l) => (
        <div className="min-w-0 max-w-[280px]">
          <p className="truncate font-semibold text-ink">
            {personName(l.contact)}
            {l.contacts?.length > 1 && <span className="font-normal text-muted"> +{l.contacts.length - 1} more</span>}
          </p>
          <p className="truncate text-[12.5px] text-muted">
            <span className="tabular">{l.reference}</span>
            {l.contact?.organization?.name && ` · ${l.contact.organization.name}`}
          </p>
        </div>
      ),
    },
    {
      key: 'interest',
      header: 'Interested in',
      cell: (l) => (
        <p className="flex min-w-0 max-w-[260px] items-center gap-1.5 text-[13px] text-ink">
          {l.brand && <span className={cn('size-1.5 shrink-0 rounded-full', brandDot(l.brand))} aria-hidden />}
          <span className="truncate">{l.interest || optionLabel(brands, l.brand) || <span className="text-subtle">Not sure yet</span>}</span>
        </p>
      ),
    },
    { key: 'source', header: 'Source', cell: (l) => <span className="text-[13px] text-navy-700">{optionLabel(sources, l.source)}</span> },
    {
      key: 'status',
      header: 'Status',
      cell: (l) => (
        <div>
          <OptionBadge list="leadStatuses" value={l.status} />
          {l.deal && <p className="mt-0.5 text-[11.5px] text-muted tabular">{l.deal.reference}</p>}
        </div>
      ),
    },
    { key: 'owner', header: 'Owner', cell: (l) => <PersonCell person={l.owner} empty="—" /> },
    {
      key: 'createdAt',
      header: 'Added',
      cell: (l) => (
        <Tooltip content={formatDateTime(l.createdAt)}>
          <span className="text-[13px] whitespace-nowrap text-navy-600 tabular">{relativeTime(l.createdAt)}</span>
        </Tooltip>
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (l) => (
        // keep clicks here from opening the drawer
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
        <span className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {canEdit && OPEN.includes(l.status) && (
            <>
              {/* only qualified leads go to sales */}
              {l.status === 'qualified' && (
                <Button size="xs" variant="secondary" icon={Send} onClick={() => setSending(l)} aria-label={`Send ${l.reference} to sales`}>
                  Send to sales
                </Button>
              )}
              <Dropdown label={`${l.reference} actions`} trigger={<IconButton icon={MoreHorizontal} size="xs" label={`${l.reference} actions`} />}>
                {l.status === 'new' && (
                  <DropdownItem icon={MessageCircle} onSelect={() => quickStatus(l, 'contacted')}>
                    Mark contacted
                  </DropdownItem>
                )}
                {l.status !== 'qualified' && (
                  <DropdownItem icon={ThumbsUp} onSelect={() => quickStatus(l, 'qualified')}>
                    Mark qualified
                  </DropdownItem>
                )}
                <DropdownItem onSelect={() => setFilters({ lead: l.id }, { resetPage: false })}>Open lead</DropdownItem>
              </Dropdown>
            </>
          )}
          {l.deal && canSeeDeals && (
            <Link to={`/sales/${l.deal.id}`} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-medium text-brand-700 hover:bg-brand-50">
              <TrendingUp className="size-3.5" /> {l.deal.reference}
            </Link>
          )}
        </span>
      ),
    },
  ];

  async function quickStatus(lead, status) {
    const r = await dispatch(updateLeadAsyncThunk({ id: lead.id, status }));
    if (!r.error) load();
  }

  const removeSelected = async () => {
    setDeleting(true);
    try {
      const { data } = await ApiRequests.deleteLeads(selected);
      toast.success(`${data.deleted} ${data.deleted === 1 ? 'lead' : 'leads'} deleted`);
      setConfirmDelete(false);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const convert = async (body) => {
    const r = await dispatch(convertLeadAsyncThunk({ id: sending.id, ...body }));
    if (!r.error) {
      setSending(null);
      load();
    }
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Marketing' }, { label: 'Leads' }]}
        title="Leads"
        description={stats ? `${stats.open} open · ${stats.convertedMonth} sent to sales this month. Qualified leads go to the sales pipeline as deals.` : 'People interested in our products who are not ready for sales yet.'}
        actions={
          canCreate && (
            <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" icon={FileUp} onClick={() => setImporting(true)}>
              Import CSV
            </Button>
            <Tooltip content={<span className="flex items-center gap-1.5">Shortcut <Kbd className="h-4 border-navy-700 bg-navy-800 text-white shadow-none">N</Kbd></span>}>
              <Button variant="accent" icon={Plus} onClick={() => setFilters({ lead: 'new' }, { resetPage: false })}>
                New lead
              </Button>
            </Tooltip>
            </div>
          )
        }
      />

      <Card className="min-w-0 animate-slide-up">
        <div className="flex flex-col gap-3 border-b border-line bg-surface-muted/60 px-5 py-3">
          <div className="-mx-1 overflow-x-auto px-1">
            <SegmentedControl aria-label="Lead status" size="sm" items={tabs} value={filters.status} onChange={(v) => setFilters({ status: v })} />
          </div>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1 lg:max-w-xs">
              <SearchInput ref={searchRef} value={search} onChange={setSearch} placeholder="Name, email, practice or LEAD-…" aria-label="Search leads" />
              {!search && <Kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 sm:inline-flex">/</Kbd>}
            </div>
            <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
              <Select size="sm" className="w-40" aria-label="Filter by brand" value={filters.brand} onChange={(v) => setFilters({ brand: v })} options={[{ value: '', label: 'All brands' }, ...brands.map((b) => ({ ...b, dot: brandDot(b.value) }))]} />
              <Select size="sm" className="w-40" aria-label="Filter by source" value={filters.source} onChange={(v) => setFilters({ source: v })} options={[{ value: '', label: 'Any source' }, ...sources]} />
              <Select
                size="sm"
                className="w-36"
                aria-label="Filter by owner"
                value={filters.owner}
                onChange={(v) => setFilters({ owner: v })}
                options={[
                  { value: '', label: 'Any owner' },
                  { value: 'me', label: 'My leads' },
                  { value: 'unassigned', label: 'Unassigned' },
                ]}
              />
            </div>
          </div>
        </div>
        <FilterChips chips={chips} total={list.totalResults} onClearAll={clearAll} />
        <SelectionBar count={selected.length} noun="lead" onClear={() => setSelected([])}>
          <Button size="sm" variant="danger" icon={Trash2} onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
        </SelectionBar>
        <DataTable
          selection={canDelete ? { selected, onChange: setSelected, label: (l) => `${l.reference} ${personName(l.contact)}` } : undefined}
          columns={columns}
          rows={list.results}
          loading={loadings.getLeads}
          onRowClick={(l) => setFilters({ lead: l.id }, { resetPage: false })}
          rowClassName={(l) => (l.status === 'disqualified' ? '[&_td]:opacity-70' : undefined)}
          empty={
            chips.length ? (
              <EmptyState icon={SearchX} title="No leads match" description="Try another search or clear the filters." action={<Button variant="secondary" onClick={clearAll}>Clear filters</Button>} compact />
            ) : (
              <EmptyState
                icon={Megaphone}
                title={filters.status === 'open' ? 'No open leads' : 'No leads here'}
                description="Add people you meet at events, from referrals or campaigns. Send them to sales once they're qualified."
                action={canCreate && <Button variant="accent" icon={Plus} onClick={() => setFilters({ lead: 'new' }, { resetPage: false })}>New lead</Button>}
              />
            )
          }
        />
        <div className="border-t border-line">
          <Pagination {...list} pageSizes={[25, 50, 100]} onPageChange={(page) => setFilters({ page }, { resetPage: false })} onLimitChange={(limit) => setFilters({ limit })} />
        </div>
      </Card>

      {canCreate && <ImportLeadsDialog open={importing} onClose={() => setImporting(false)} onImported={load} />}
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${selected.length} ${selected.length === 1 ? 'lead' : 'leads'}?`}
        description="They're removed with their history. Deals they were sent to stay in the sales pipeline, and the customers stay in the CRM."
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={removeSelected}
      />
      <ConvertLeadDialog open={!!sending} lead={sending} onClose={() => setSending(null)} onConfirm={convert} loading={loadings.convertLead} />
      <LeadDrawer
        leadId={filters.lead || null}
        onClose={() => setFilters({ lead: '' }, { resetPage: false })}
        onChanged={(created) => {
          load();
          if (created?.id) setFilters({ lead: created.id }, { resetPage: false });
        }}
      />
    </div>
  );
}
