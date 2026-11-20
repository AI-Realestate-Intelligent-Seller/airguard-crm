import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { BellOff, BellRing, Download, MailPlus, Mails, MoreHorizontal, SearchX, Table2, Trash2, TrendingDown, TrendingUp, UserPlus } from 'lucide-react';
import {
  Avatar,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  DataTable,
  Dropdown,
  DropdownItem,
  DropdownSeparator,
  EmptyState,
  Field,
  IconButton,
  Input,
  Modal,
  ModalBody,
  ModalFooter,
  PageHeader,
  Pagination,
  SearchInput,
  SegmentedControl,
  Select,
  SelectionBar,
  Skeleton,
  StatCard,
  Textarea,
  Tooltip,
} from '@/components/ui';
import { toast } from 'sonner';
import { FilterChips, OptionBadge } from '@/components/records';
import { ApiRequests } from '@/service/ApiRequests';
import { getErrorMessage } from '@/helpers/apiError';
import {
  addSubscriberAsyncThunk,
  deleteSubscriberAsyncThunk,
  exportSubscribersAsyncThunk,
  getNewsletterStatsAsyncThunk,
  getSubscribersAsyncThunk,
  setSubscriberStatusAsyncThunk,
} from '@/redux/pagesSlices/newsletterSlice';
import { usePermission } from '@/hooks/usePermission';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { optionLabel, useOptions } from '@/hooks/useOptions';
import { formatDate, formatDateTime, relativeTime } from '@/utils/format';
import { isEmail } from '@/utils/validation';
import GrowthChart from './components/GrowthChart';

const DEFAULTS = { q: '', status: '', source: '', sort: 'subscribedAt:desc', page: '1', limit: '25', days: '30' };

function AddSubscriberModal({ open, onClose, onAdded }) {
  const dispatch = useDispatch();
  const sources = useOptions('subscriptionSources');
  const loading = useSelector((s) => s.newsletter.loadings.addSubscriber);
  const [form, setForm] = useState({ email: '', firstName: '', source: 'manual' });
  const [error, setError] = useState('');
  useEffect(() => {
    if (open) {
      setForm({ email: '', firstName: '', source: 'manual' });
      setError('');
    }
  }, [open]);
  const submit = async (e) => {
    e.preventDefault();
    if (!isEmail(form.email)) return setError('Enter a valid email');
    const r = await dispatch(addSubscriberAsyncThunk(form));
    if (!r.error) {
      onAdded();
      onClose();
    }
    return undefined;
  };
  return (
    <Modal open={open} onClose={onClose} icon={MailPlus} title="Add a subscriber" description="Only add people who asked to receive the newsletter.">
      <form onSubmit={submit}>
        <ModalBody className="space-y-4">
          <Field label="Email" required error={error}>
            <Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} data-autofocus />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" optional>
              <Input value={form.firstName} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} />
            </Field>
            <Field label="Where they signed up">
              <Select value={form.source} onChange={(v) => setForm((f) => ({ ...f, source: v }))} options={sources.filter((s) => s.value !== 'website')} />
            </Field>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="accent" icon={UserPlus} loading={loading}>
            Subscribe
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

function SourceBreakdown({ stats }) {
  const sources = useOptions('subscriptionSources');
  if (!stats) return <Skeleton className="h-32 w-full" />;
  const total = stats.bySource.reduce((s, r) => s + r.count, 0);
  if (!total) return <p className="text-[13px] text-subtle">No active subscribers yet.</p>;
  return (
    <ul className="space-y-3">
      {stats.bySource.map((r) => {
        const pct = Math.round((r.count / total) * 100);
        return (
          <li key={r.source}>
            <div className="mb-1 flex items-baseline justify-between text-[13px]">
              <span className="text-navy-800">{optionLabel(sources, r.source)}</span>
              <span className="text-xs text-muted tabular">
                <span className="font-semibold text-ink">{r.count}</span> · {pct}%
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-mist-200">
              <div className="h-full rounded-full bg-navy-800 transition-[width] duration-500" style={{ width: `${Math.max(pct, 2)}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function NewsletterPage() {
  const dispatch = useDispatch();
  const { list, stats, loadings } = useSelector((s) => s.newsletter);
  const sources = useOptions('subscriptionSources');
  const canCreate = usePermission('newsletter:create');
  const canUpdate = usePermission('newsletter:update');
  const canDelete = usePermission('newsletter:delete');

  const [filters, setFilters] = useUrlFilters(DEFAULTS);
  const [search, setSearch] = useState(filters.q);
  const debouncedSearch = useDebouncedValue(search, 300);
  const [adding, setAdding] = useState(false);
  const [showTable, setShowTable] = useState(false);
  const [dialog, setDialog] = useState({ type: null, sub: null });
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (debouncedSearch !== filters.q) setFilters({ q: debouncedSearch });
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const listFilter = useMemo(
    () => ({
      ...(filters.q && { search: filters.q }),
      ...(filters.status && { status: filters.status }),
      ...(filters.source && { source: filters.source }),
    }),
    [filters.q, filters.status, filters.source]
  );

  const [selected, setSelected] = useState([]);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const loadList = useCallback(() => {
    setSelected([]); // a new page / filter starts with nothing selected
    return dispatch(getSubscribersAsyncThunk({ ...listFilter, page: Number(filters.page), limit: Number(filters.limit), sortBy: filters.sort }));
  }, [dispatch, listFilter, filters.page, filters.limit, filters.sort]);

  const eraseSelected = async () => {
    setBulkBusy(true);
    try {
      const { data } = await ApiRequests.deleteSubscribers(selected);
      toast.success(`${data.deleted} ${data.deleted === 1 ? 'subscriber' : 'subscribers'} erased`);
      setConfirmBulk(false);
      loadList();
      loadStats();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBulkBusy(false);
    }
  };
  const loadStats = useCallback(() => dispatch(getNewsletterStatsAsyncThunk(Number(filters.days))), [dispatch, filters.days]);

  useEffect(() => {
    loadList();
  }, [loadList]);
  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const refresh = () => {
    loadList();
    loadStats();
  };
  const close = () => setDialog({ type: null, sub: dialog.sub });
  const open = (type, sub) => {
    setReason('');
    setDialog({ type, sub });
  };
  const run = async (thunk) => {
    const r = await dispatch(thunk);
    if (!r.error) {
      close();
      refresh();
    }
  };

  const net = stats ? stats.newInPeriod - stats.lostInPeriod : 0;
  const churn = stats && stats.subscribed + stats.lostInPeriod ? Math.round((stats.lostInPeriod / (stats.subscribed + stats.lostInPeriod)) * 1000) / 10 : 0;

  const chips = [
    filters.q && { key: 'q', label: `“${filters.q}”`, clear: () => { setSearch(''); setFilters({ q: '' }); } },
    filters.source && { key: 's', label: optionLabel(sources, filters.source), clear: () => setFilters({ source: '' }) },
  ].filter(Boolean);

  const columns = [
    {
      key: 'email',
      header: 'Subscriber',
      sortable: true,
      cell: (s) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar user={{ id: s.id, firstName: s.firstName, email: s.email }} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium text-ink">{s.email}</p>
            <p className="truncate text-[12.5px] text-muted">{s.firstName || (s.contact ? 'Linked customer' : '—')}</p>
          </div>
        </div>
      ),
    },
    { key: 'status', header: 'Status', sortable: true, cell: (s) => <OptionBadge list="subscriptionStatuses" value={s.status} /> },
    { key: 'source', header: 'Source', sortable: true, cell: (s) => <span className="text-navy-700">{optionLabel(sources, s.source)}</span> },
    {
      key: 'subscribedAt',
      header: 'Subscribed',
      sortable: true,
      cell: (s) => (
        <Tooltip content={formatDateTime(s.subscribedAt)}>
          <span className="whitespace-nowrap text-navy-600 tabular">{formatDate(s.subscribedAt)}</span>
        </Tooltip>
      ),
    },
    {
      key: 'unsubscribedAt',
      header: 'Unsubscribed',
      sortable: true,
      cell: (s) =>
        s.unsubscribedAt ? (
          <Tooltip content={s.unsubscribeReason ? `Reason: ${s.unsubscribeReason}` : formatDateTime(s.unsubscribedAt)}>
            <span className="whitespace-nowrap text-navy-600 tabular">{relativeTime(s.unsubscribedAt)}</span>
          </Tooltip>
        ) : (
          <span className="text-subtle">—</span>
        ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      className: 'w-14',
      cell: (s) =>
        canUpdate || canDelete ? (
          <Dropdown label={`Actions for ${s.email}`} trigger={<IconButton icon={MoreHorizontal} label={`Actions for ${s.email}`} size="sm" />}>
            {canUpdate && s.status === 'subscribed' && <DropdownItem icon={BellOff} onSelect={() => open('unsubscribe', s)}>Unsubscribe</DropdownItem>}
            {canUpdate && s.status === 'unsubscribed' && <DropdownItem icon={BellRing} onSelect={() => open('resubscribe', s)}>Resubscribe</DropdownItem>}
            {canDelete && canUpdate && <DropdownSeparator />}
            {canDelete && <DropdownItem icon={Trash2} danger onSelect={() => open('delete', s)} description="For data-removal requests">Erase permanently</DropdownItem>}
          </Dropdown>
        ) : null,
    },
  ];

  const sub = dialog.sub;

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Marketing' }, { label: 'Newsletter' }]}
        title="Newsletter"
        description="Who's subscribed, where they signed up, and who left. Website sign-ups arrive automatically."
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" icon={Download} loading={loadings.exportSubscribers} onClick={() => dispatch(exportSubscribersAsyncThunk(listFilter))}>
              Export CSV
            </Button>
            {canCreate && (
              <Button variant="accent" icon={UserPlus} onClick={() => setAdding(true)}>
                Add subscriber
              </Button>
            )}
          </div>
        }
      />

      <div className="mb-6 grid animate-slide-up grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Subscribers" value={stats?.subscribed ?? '–'} icon={Mails} accent="navy" loading={!stats} hint="Currently receiving the newsletter" onClick={() => setFilters({ status: 'subscribed' })} active={filters.status === 'subscribed'} />
        <StatCard label="New sign-ups" value={stats?.newInPeriod ?? '–'} icon={TrendingUp} accent="emerald" loading={!stats} hint={`Last ${filters.days} days`} />
        <StatCard label="Unsubscribed" value={stats?.lostInPeriod ?? '–'} icon={TrendingDown} accent="accent" loading={!stats} hint={stats ? `${churn}% churn · last ${filters.days} days` : undefined} onClick={() => setFilters({ status: 'unsubscribed' })} active={filters.status === 'unsubscribed'} />
        <StatCard label="Net growth" value={stats ? `${net > 0 ? '+' : ''}${net}` : '–'} icon={net >= 0 ? TrendingUp : TrendingDown} accent="mist" loading={!stats} hint={`Last ${filters.days} days`} />
      </div>

      <div className="mb-6 grid animate-slide-up gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Card>
          <CardHeader
            title="Growth"
            description="Total subscribers, with daily sign-ups and unsubscribes"
            action={
              <div className="flex items-center gap-2">
                <Tooltip content={showTable ? 'Hide table' : 'Show as table'}>
                  <IconButton icon={Table2} label="Toggle table view" size="sm" variant={showTable ? 'secondary' : 'ghost'} onClick={() => setShowTable((v) => !v)} />
                </Tooltip>
                <SegmentedControl
                  size="sm"
                  aria-label="Period"
                  value={filters.days}
                  onChange={(v) => setFilters({ days: v }, { resetPage: false })}
                  items={[
                    { value: '7', label: '7d' },
                    { value: '30', label: '30d' },
                    { value: '90', label: '90d' },
                  ]}
                />
              </div>
            }
          />
          <CardBody>{stats ? <GrowthChart series={stats.series} showTable={showTable} /> : <Skeleton className="h-64 w-full" />}</CardBody>
        </Card>
        <Card>
          <CardHeader title="Where subscribers come from" description="Active subscribers by sign-up source" />
          <CardBody>
            <SourceBreakdown stats={stats} />
          </CardBody>
        </Card>
      </div>

      <Card className="animate-slide-up">
        <div className="flex flex-col gap-3 border-b border-line bg-surface-muted/60 px-5 py-3 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1 lg:max-w-sm">
            <SearchInput value={search} onChange={setSearch} placeholder="Search email or name…" aria-label="Search subscribers" />
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
            <Select size="sm" className="w-44" aria-label="Filter by source" value={filters.source} onChange={(v) => setFilters({ source: v })} options={[{ value: '', label: 'All sources' }, ...sources]} />
            <SegmentedControl
              size="sm"
              aria-label="Status"
              value={filters.status}
              onChange={(v) => setFilters({ status: v })}
              items={[
                { value: '', label: 'All', count: stats ? stats.subscribed + stats.unsubscribed : undefined },
                { value: 'subscribed', label: 'Subscribed', count: stats?.subscribed },
                { value: 'unsubscribed', label: 'Unsubscribed', count: stats?.unsubscribed },
              ]}
            />
          </div>
        </div>
        <FilterChips chips={chips} total={list.totalResults} onClearAll={() => { setSearch(''); setFilters({ q: '', source: '' }); }} />
        <SelectionBar count={selected.length} noun="subscriber" onClear={() => setSelected([])}>
          <Button size="sm" variant="secondary" icon={Download} loading={loadings.exportSubscribers} onClick={() => dispatch(exportSubscribersAsyncThunk({ ids: selected.join(',') }))}>
            Export CSV
          </Button>
          {canDelete && (
            <Button size="sm" variant="danger" icon={Trash2} onClick={() => setConfirmBulk(true)}>
              Erase
            </Button>
          )}
        </SelectionBar>
        <DataTable
          selection={{ selected, onChange: setSelected, label: (s) => s.email }}
          columns={columns}
          rows={list.results}
          loading={loadings.getSubscribers}
          sort={filters.sort}
          onSortChange={(sort) => setFilters({ sort }, { resetPage: false })}
          rowClassName={(s) => (s.status === 'unsubscribed' ? '[&_td]:opacity-70' : undefined)}
          empty={
            chips.length || filters.status ? (
              <EmptyState icon={SearchX} title="No subscribers match" compact />
            ) : (
              <EmptyState icon={Mails} title="No subscribers yet" description="Sign-ups from the website's newsletter form appear here." action={canCreate && <Button variant="accent" icon={UserPlus} onClick={() => setAdding(true)}>Add a subscriber</Button>} />
            )
          }
        />
        <div className="border-t border-line">
          <Pagination {...list} pageSizes={[25, 50, 100]} onPageChange={(page) => setFilters({ page }, { resetPage: false })} onLimitChange={(limit) => setFilters({ limit })} />
        </div>
      </Card>

      <ConfirmDialog
        open={confirmBulk}
        onClose={() => setConfirmBulk(false)}
        title={`Erase ${selected.length} ${selected.length === 1 ? 'subscriber' : 'subscribers'}?`}
        description="Removes these addresses and their subscription history permanently. Use this for data-removal requests; to stop emails, unsubscribe instead."
        confirmLabel="Erase permanently"
        loading={bulkBusy}
        onConfirm={eraseSelected}
      />
      <AddSubscriberModal open={adding} onClose={() => setAdding(false)} onAdded={refresh} />
      {sub && (
        <>
          <ConfirmDialog
            open={dialog.type === 'unsubscribe'}
            onClose={close}
            tone="primary"
            title={`Unsubscribe ${sub.email}?`}
            description="They stop receiving the newsletter. They can sign up again themselves on the website."
            confirmLabel="Unsubscribe"
            loading={loadings.setSubscriberStatus}
            onConfirm={() => run(setSubscriberStatusAsyncThunk({ id: sub.id, status: 'unsubscribed', reason }))}
          >
            <Field label="Reason" optional>
              <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Asked by phone" data-autofocus />
            </Field>
          </ConfirmDialog>
          <ConfirmDialog
            open={dialog.type === 'resubscribe'}
            onClose={close}
            tone="primary"
            title={`Resubscribe ${sub.email}?`}
            description={`They unsubscribed ${relativeTime(sub.unsubscribedAt)}${sub.unsubscribeReason ? ` (“${sub.unsubscribeReason}”)` : ''}. Only continue if they asked to receive the newsletter again.`}
            confirmLabel="They asked — resubscribe"
            loading={loadings.setSubscriberStatus}
            onConfirm={() => run(setSubscriberStatusAsyncThunk({ id: sub.id, status: 'subscribed' }))}
          />
          <ConfirmDialog
            open={dialog.type === 'delete'}
            onClose={close}
            title={`Erase ${sub.email}?`}
            description="Removes this address and its subscription history permanently. Use this for data-removal requests; to stop emails, unsubscribe instead."
            confirmLabel="Erase permanently"
            confirmText={sub.email}
            loading={loadings.deleteSubscriber}
            onConfirm={() => run(deleteSubscriberAsyncThunk(sub.id))}
          />
        </>
      )}
    </div>
  );
}
