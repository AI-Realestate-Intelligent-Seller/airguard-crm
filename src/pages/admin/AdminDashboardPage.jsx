import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import {
  AlarmClock,
  CalendarClock,
  CalendarDays,
  FileSignature,
  Globe,
  Inbox,
  LifeBuoy,
  Mails,
  Megaphone,
  Package,
  RefreshCw,
  ShieldAlert,
  ShoppingBag,
  Table2,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, Button, Card, CardBody, CardHeader, IconButton, PageHeader, SegmentedControl, Skeleton, Tooltip } from '@/components/ui';
import { brandDot, personName } from '@/components/records';
import TrendChart from '@/components/charts/TrendChart';
import BarList from '@/components/charts/BarList';
import KpiTile from '@/components/charts/KpiTile';
import ActivityFeed from '@/components/activity/ActivityFeed';
import { getActivityAsyncThunk } from '@/redux/pagesSlices/activitySlice';
import { ApiRequests } from '@/service/ApiRequests';
import { getErrorMessage } from '@/helpers/apiError';
import { optionLabel, useOptions } from '@/hooks/useOptions';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { formatResponseTime, relativeTime } from '@/utils/format';
import { money, shortMoney } from '@/pages/sales/salesUtils';
import { cn } from '@/utils/cn';

/** Categorical slots for the activity chart, validated (CVD + normal vision) with the dataviz checker. */
const SERIES = { blue: '#4067b1', orange: '#eb6834', aqua: '#1baf7a' };
const RANGES = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: '365', label: '12 months' },
];
const count = (v) => Math.round(v).toLocaleString('en-US');

/** Card with an optional "table" toggle for its chart. */
function ChartCard({ title, description, icon, children, table, onTable, className, action }) {
  return (
    <Card className={cn('animate-slide-up', className)}>
      <CardHeader
        icon={icon}
        title={title}
        description={description}
        action={
          <span className="flex items-center gap-1">
            {action}
            {onTable && <IconButton icon={Table2} size="sm" variant={table ? 'secondary' : 'ghost'} label={table ? 'Show the chart' : 'Show as a table'} onClick={onTable} aria-pressed={table} />}
          </span>
        }
      />
      <CardBody>{children}</CardBody>
    </Card>
  );
}

/** Small figure with a label (workspace snapshot). */
function Figure({ icon: Icon, label, value, to, tone }) {
  const body = (
    <>
      <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', tone === 'warn' ? 'bg-amber-100 text-amber-800' : 'bg-mist-100 text-navy-600')}>
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-[17px] leading-tight font-semibold text-ink tabular-nums">{value}</span>
        <span className="block truncate text-[12px] text-muted">{label}</span>
      </span>
    </>
  );
  return to ? (
    <Link to={to} className="flex items-center gap-2.5 rounded-xl p-2 transition-colors hover:bg-mist-100">
      {body}
    </Link>
  ) : (
    <div className="flex items-center gap-2.5 p-2">{body}</div>
  );
}

/**
 * Super Admin overview of the whole workspace for a period: headline numbers against the period
 * before, revenue and activity over time, sales by brand, best sellers, the pipeline and the
 * sales team, leads, inquiries, the team and the latest activity.
 */
export default function AdminDashboardPage() {
  const dispatch = useDispatch();
  const brands = useOptions('brands');
  const stages = useOptions('dealStages');
  const leadStatuses = useOptions('leadStatuses');
  const leadSources = useOptions('leadSources');
  const orderStatuses = useOptions('orderStatuses');
  const activity = useSelector((s) => s.activity);
  const [filters, setFilters] = useUrlFilters({ days: '30' });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadedAt, setLoadedAt] = useState(null);
  const [tables, setTables] = useState({});
  const toggle = (k) => setTables((t) => ({ ...t, [k]: !t[k] }));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await ApiRequests.getAdminOverview(Number(filters.days));
      setData(res.data);
      setLoadedAt(new Date());
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters.days]);

  useEffect(() => {
    load();
    dispatch(getActivityAsyncThunk({ limit: 10 }));
  }, [load, dispatch]);

  const range = RANGES.find((r) => r.value === filters.days) || RANGES[1];
  const period = `previous ${range.label}`;
  const k = data?.kpis;
  const series = data?.series || [];
  const unit = data?.range.unit || 'day';
  const cur = data?.range.currency || 'USD';
  const usd = (v, axis) => (axis ? shortMoney(v, cur) : money(Math.round(v * 100) / 100, cur));
  const trend = (key) => series.map((d) => d[key]);
  const w = data?.workspace;

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Administration' }, { label: 'Admin dashboard' }]}
        title="Admin dashboard"
        description={loadedAt ? `Everything across the workspace for the last ${range.label}, compared with the ${range.label} before. Updated ${relativeTime(loadedAt)}.` : 'Everything across the workspace at a glance.'}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl aria-label="Period" items={RANGES} value={filters.days} onChange={(v) => setFilters({ days: v })} />
            <Tooltip content="Refresh">
              <IconButton icon={RefreshCw} label="Refresh" variant="secondary" onClick={load} disabled={loading} className={cn(loading && '[&_svg]:animate-spin')} />
            </Tooltip>
          </div>
        }
      />

      {/* headline numbers */}
      <section className="mb-6 grid animate-slide-up grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6" aria-label="Headline numbers">
        <KpiTile label="Revenue" kpi={k?.revenue} format={(v) => usd(v, true)} trend={trend('revenue')} color={SERIES.blue} periodLabel={period} loading={!data} />
        <KpiTile label="Orders" kpi={k?.orders} format={count} trend={trend('orders')} color={SERIES.blue} periodLabel={period} loading={!data} />
        <KpiTile label="Average order" kpi={k?.averageOrder} format={(v) => usd(v, true)} color={SERIES.blue} periodLabel={period} loading={!data} />
        <KpiTile label="Deals won" kpi={k?.wonValue} format={(v) => usd(v, true)} trend={trend('wonValue')} color={SERIES.aqua} periodLabel={period} loading={!data} />
        <KpiTile label="New leads" kpi={k?.newLeads} format={count} trend={trend('leads')} color={SERIES.blue} periodLabel={period} loading={!data} />
        <KpiTile label="Inquiries" kpi={k?.inquiries} format={count} trend={trend('inquiries')} color={SERIES.orange} periodLabel={period} loading={!data} />
      </section>

      {!data ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      ) : (
        <div className={cn('space-y-6 transition-opacity', loading && 'opacity-60')}>
          {/* sales */}
          <div className="grid items-start gap-6 lg:grid-cols-3">
            <ChartCard
              className="lg:col-span-2"
              icon={TrendingUp}
              title="Revenue"
              description={`Orders placed, ${unit === 'week' ? 'per week' : 'per day'} (cancelled and returned left out) · ${count(k.orders.current)} orders, ${data.sales.websiteOrders} from the website`}
              table={tables.revenue}
              onTable={() => toggle('revenue')}
            >
              <TrendChart data={series} series={[{ key: 'revenue', label: 'Revenue', color: SERIES.blue }]} format={usd} unit={unit} showTable={tables.revenue} ariaLabel={`Revenue over the last ${range.label}`} />
            </ChartCard>
            <ChartCard icon={ShoppingBag} title="Sales by brand" description="Revenue from order lines in the period">
              <BarList
                aria-label="Revenue by brand"
                rows={data.sales.byBrand.map((b) => ({ key: b.brand || 'none', label: b.brand ? optionLabel(brands, b.brand) : 'No brand', dot: brandDot(b.brand), value: b.revenue, hint: `${count(b.units)} units` }))}
                format={(v) => usd(v)}
                empty="No sales in this period"
              />
              <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 text-[12.5px]">
                <div>
                  <dt className="text-muted">To ship</dt>
                  <dd className="text-[15px] font-semibold text-ink tabular-nums">{count(data.sales.toShip)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Payments due</dt>
                  <dd className="text-[15px] font-semibold text-ink tabular-nums">{usd(data.sales.balanceDue)}</dd>
                </div>
              </dl>
            </ChartCard>
          </div>

          {/* activity + pipeline */}
          <div className="grid items-start gap-6 lg:grid-cols-3">
            <ChartCard
              className="lg:col-span-2"
              icon={CalendarDays}
              title="Activity"
              description={`New leads, inquiries and deals won, ${unit === 'week' ? 'per week' : 'per day'}`}
              table={tables.activity}
              onTable={() => toggle('activity')}
            >
              <TrendChart
                data={series}
                series={[
                  { key: 'leads', label: 'New leads', color: SERIES.blue },
                  { key: 'inquiries', label: 'Inquiries', color: SERIES.orange },
                  { key: 'won', label: 'Deals won', color: SERIES.aqua },
                ]}
                format={count}
                unit={unit}
                showTable={tables.activity}
                ariaLabel="New leads, inquiries and deals won over time"
              />
            </ChartCard>
            <ChartCard
              icon={TrendingUp}
              title="Open pipeline"
              description={`${count(data.pipeline.open)} deals · ${usd(data.pipeline.openValue)}`}
              action={
                <Link to="/sales" className="text-[12.5px] font-medium text-brand-700 hover:underline">
                  Open
                </Link>
              }
            >
              <BarList
                aria-label="Open deals by stage"
                rows={data.pipeline.byStage.map((s) => ({ key: s.stage, label: optionLabel(stages, s.stage), value: s.value, display: usd(s.value), hint: `${s.count} ${s.count === 1 ? 'deal' : 'deals'} · ${s.probability}%` }))}
                empty="No open deals"
              />
              <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4 text-[12.5px]">
                <div>
                  <dt className="text-muted">Won</dt>
                  <dd className="text-[15px] font-semibold text-ink tabular-nums">{data.pipeline.won}</dd>
                </div>
                <div>
                  <dt className="text-muted">Win rate</dt>
                  <dd className="text-[15px] font-semibold text-ink tabular-nums">{data.pipeline.winRate === null ? '—' : `${data.pipeline.winRate}%`}</dd>
                </div>
                <div>
                  <dt className="text-muted">Overdue</dt>
                  <dd className={cn('flex items-center gap-1 text-[15px] font-semibold tabular-nums', data.pipeline.overdue ? 'text-danger-700' : 'text-ink')}>
                    {data.pipeline.overdue > 0 && <AlarmClock className="size-3.5" aria-hidden />}
                    {data.pipeline.overdue}
                  </dd>
                </div>
              </dl>
            </ChartCard>
          </div>

          {/* best sellers + sales team */}
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <ChartCard icon={Package} title="Best sellers" description="By revenue in the period">
              {data.sales.topProducts.length ? (
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="text-left text-[11.5px] tracking-wide text-navy-500 uppercase">
                      <th className="pb-2 font-semibold">Product</th>
                      <th className="pb-2 text-right font-semibold">Units</th>
                      <th className="pb-2 text-right font-semibold">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.sales.topProducts.map((p) => (
                      <tr key={`${p.name}-${p.brand}`} className="border-t border-line">
                        <td className="py-2">
                          <span className="flex min-w-0 items-center gap-1.5">
                            {p.brand && <span className={cn('size-1.5 shrink-0 rounded-full', brandDot(p.brand))} aria-hidden />}
                            <span className="truncate text-ink">{p.name}</span>
                          </span>
                        </td>
                        <td className="py-2 text-right text-navy-700 tabular-nums">{count(p.units)}</td>
                        <td className="py-2 text-right font-semibold text-ink tabular-nums">{usd(p.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="py-4 text-[13px] text-muted">No sales in this period</p>
              )}
            </ChartCard>
            <ChartCard icon={Users} title="Sales team" description="Won in the period, open pipeline and overdue follow-ups">
              {data.pipeline.team.length ? (
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="text-left text-[11.5px] tracking-wide text-navy-500 uppercase">
                      <th className="pb-2 font-semibold">Owner</th>
                      <th className="pb-2 text-right font-semibold">Won</th>
                      <th className="pb-2 text-right font-semibold">Open</th>
                      <th className="pb-2 text-right font-semibold">Overdue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.pipeline.team.map((t) => (
                      <tr key={t.id} className="border-t border-line">
                        <td className="py-2">
                          <span className="flex min-w-0 items-center gap-2">
                            <Avatar user={t} size="xs" />
                            <span className="truncate text-ink">{personName(t)}</span>
                          </span>
                        </td>
                        <td className="py-2 text-right tabular-nums">
                          <span className="font-semibold text-ink">{usd(t.wonValue, true)}</span> <span className="text-muted">· {t.won}</span>
                        </td>
                        <td className="py-2 text-right text-navy-700 tabular-nums">
                          {usd(t.openValue, true)} <span className="text-muted">· {t.open}</span>
                        </td>
                        <td className={cn('py-2 text-right tabular-nums', t.overdue ? 'font-semibold text-danger-700' : 'text-muted')}>{t.overdue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="py-4 text-[13px] text-muted">No deals have owners yet</p>
              )}
            </ChartCard>
          </div>

          {/* leads · inquiries · people */}
          <div className="grid items-start gap-6 lg:grid-cols-3">
            <ChartCard
              icon={Megaphone}
              title="Leads"
              description={`${count(data.leads.open)} open · ${count(data.leads.converted)} sent to sales in the period`}
              action={
                <Link to="/leads" className="text-[12.5px] font-medium text-brand-700 hover:underline">
                  Open
                </Link>
              }
            >
              <BarList
                aria-label="Leads by status"
                rows={leadStatuses.map((s) => ({ key: s.value, label: s.label, value: data.leads.byStatus[s.value] || 0, display: count(data.leads.byStatus[s.value] || 0) }))}
                empty="No leads yet"
              />
              <p className="mt-5 mb-2 border-t border-line pt-4 text-[12px] font-medium text-navy-600">New leads by source</p>
              <BarList
                aria-label="New leads by source"
                rows={data.leads.bySource.map((s) => ({ key: s.source, label: optionLabel(leadSources, s.source), value: s.count, display: count(s.count) }))}
                empty="No new leads in this period"
              />
            </ChartCard>
            <ChartCard
              icon={Inbox}
              title="Inquiries"
              description={`${count(data.inquiries.open)} open · ${count(data.inquiries.unassigned)} waiting for an owner`}
              action={
                <Link to="/inquiries" className="text-[12.5px] font-medium text-brand-700 hover:underline">
                  Open
                </Link>
              }
            >
              <BarList
                aria-label="Inquiries by inbox"
                color={SERIES.orange}
                rows={data.inquiries.byInbox.map((b) => ({ key: b.key, label: b.name, value: b.created, display: count(b.created), hint: `${b.open} open` }))}
                empty="No inquiries in this period"
              />
              <p className="mt-5 border-t border-line pt-4 text-[12.5px] text-muted">
                Median first response in the period:{' '}
                <span className="font-semibold text-ink">{data.inquiries.medianFirstResponseMinutes === null ? '—' : formatResponseTime(data.inquiries.medianFirstResponseMinutes)}</span>
              </p>
            </ChartCard>
            <ChartCard
              icon={Users}
              title="Team"
              description={`${count(data.people.active)} active · ${count(data.people.activeToday)} online in the last day · ${count(data.people.activeInPeriod)} in the period`}
              action={
                <Link to="/users" className="text-[12.5px] font-medium text-brand-700 hover:underline">
                  Open
                </Link>
              }
            >
              <BarList aria-label="People by role" color="#172236" rows={data.people.byRole.map((r) => ({ key: r.name, label: r.name, value: r.count, display: count(r.count) }))} empty="No active users" />
              {(data.people.inactive > 0 || data.people.joined > 0) && (
                <p className="mt-5 border-t border-line pt-4 text-[12.5px] text-muted">
                  {data.people.joined} joined in the period · {data.people.inactive} deactivated
                </p>
              )}
            </ChartCard>
          </div>

          {/* workspace snapshot + activity */}
          <div className="grid items-start gap-6 lg:grid-cols-3">
            <ChartCard className="lg:col-span-2" icon={Globe} title="Across the workspace" description="Right now, plus what happened in the period">
              <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                <Figure icon={Truck} label="Orders to ship" value={count(data.sales.toShip)} to="/orders?view=to_ship" />
                <Figure icon={Wallet} label="Payments due" value={usd(data.sales.balanceDue, true)} to="/orders?view=due" tone={data.sales.balanceDue ? 'warn' : undefined} />
                <Figure icon={CalendarClock} label="Demos coming up" value={count(w.upcomingDemos)} to="/demos" />
                <Figure icon={CalendarDays} label="Demo requests to schedule" value={count(w.demoRequests)} to="/demos" tone={w.demoRequests ? 'warn' : undefined} />
                <Figure icon={LifeBuoy} label="Open support tickets" value={count(w.openTickets)} to="/support" />
                <Figure icon={FileSignature} label="Proposals sent · scheduled" value={`${w.proposalsSent} · ${w.proposalsScheduled}`} to="/sales" />
                <Figure icon={Mails} label={`Subscribers · +${count(w.newSubscribers)} in the period`} value={count(w.subscribers)} to="/newsletter" />
                <Figure icon={Package} label="Products on the website" value={count(w.publishedProducts)} to="/products" />
                <Figure icon={ShieldAlert} label="Failed sign-ins in the period" value={count(w.failedSignIns)} to="/activity" tone={w.failedSignIns > 10 ? 'warn' : undefined} />
              </div>
              {Object.keys(data.sales.openOrdersByStatus).length > 0 && (
                <>
                  <p className="mt-5 mb-2 border-t border-line pt-4 text-[12px] font-medium text-navy-600">Open orders by status</p>
                  <BarList
                    aria-label="Open orders by status"
                    rows={orderStatuses
                      .filter((s) => data.sales.openOrdersByStatus[s.value])
                      .map((s) => ({ key: s.value, label: s.label, value: data.sales.openOrdersByStatus[s.value], display: count(data.sales.openOrdersByStatus[s.value]) }))}
                  />
                </>
              )}
            </ChartCard>
            <ChartCard
              icon={CalendarClock}
              title="Latest activity"
              action={
                <Link to="/activity" className="text-[12.5px] font-medium text-brand-700 hover:underline">
                  All
                </Link>
              }
            >
              <ActivityFeed items={activity.list.results.slice(0, 10)} loading={activity.loadings.getActivity && !activity.list.results.length} skeleton={6} />
            </ChartCard>
          </div>
          <p className="text-center text-[11.5px] text-subtle">
            Times use the business's time zone ({data.range.timezone}). <Button variant="link" size="xs" onClick={load} className="h-auto p-0 text-[11.5px]">Refresh</Button>
          </p>
        </div>
      )}
    </div>
  );
}
