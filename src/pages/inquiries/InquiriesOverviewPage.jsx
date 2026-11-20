import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { AlarmClock, ArrowRight, CircleAlert, Inbox, LifeBuoy, Mail, Plus, Settings2, Shuffle, UserRound, UserX } from 'lucide-react';
import { AvatarStack, Badge, Button, Card, CardHeader, DataTable, EmptyState, IconButton, PageHeader, Skeleton, StatCard, Tooltip } from '@/components/ui';
import { OptionBadge, PriorityBadge } from '@/components/records';
import { getInboxesAsyncThunk, getInquiriesAsyncThunk, getInquiryStatsAsyncThunk } from '@/redux/pagesSlices/inquirySlice';
import { getTicketStatsAsyncThunk } from '@/redux/pagesSlices/supportSlice';
import { usePermission } from '@/hooks/usePermission';
import { relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import { FollowUpText } from './components/FollowUp';
import { InboxTile } from './components/inboxLook';
import { ChannelIcon, inquiryPath } from './components/InquiryBits';
import InboxSettingsDrawer from './components/InboxSettingsDrawer';
import NewInquiryDrawer from './components/NewInquiryDrawer';

function Count({ label, value, tone }) {
  return (
    <div className="min-w-0">
      <p className={cn('font-display text-[20px] leading-none font-semibold tabular', value && tone ? tone : value ? 'text-ink' : 'text-subtle')}>{value}</p>
      <p className="mt-1 truncate text-[11.5px] text-muted">{label}</p>
    </div>
  );
}

function InboxCard({ inbox, canManage, onSettings }) {
  const c = inbox.counts || {};
  const team = inbox.members || [];
  return (
    <Card className="group relative flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-pop">
      <Link to={`/inquiries/${inbox.key}`} className="flex flex-1 flex-col p-5 focus-visible:outline-none" aria-label={`Open the ${inbox.name} inbox`}>
        <div className="flex items-start gap-3 pr-8">
          <InboxTile inbox={inbox} />
          <div className="min-w-0">
            <p className="font-display text-[15.5px] leading-snug font-semibold text-ink">{inbox.name}</p>
            <p className="mt-0.5 line-clamp-2 text-[12.5px] text-muted">{inbox.description}</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-4 gap-2 border-y border-line py-3.5">
          <Count label="Open" value={c.open || 0} />
          <Count label="New" value={c.new || 0} tone="text-aqua-700" />
          <Count label="Unassigned" value={c.unassigned || 0} tone="text-amber-600" />
          <Count label="Follow-ups due" value={c.followUpDue || 0} tone="text-danger-600" />
        </div>
        <div className="mt-3.5 flex items-center justify-between gap-2 text-xs text-muted">
          {team.length ? (
            <span className="flex items-center gap-2">
              <AvatarStack users={team} max={5} />
              <span>
                {team.length} {team.length === 1 ? 'person' : 'people'}
              </span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5 font-medium text-amber-700">
              <CircleAlert className="size-3.5" /> No team yet
            </span>
          )}
          <span className="flex items-center gap-2">
            {inbox.receivesEmail && (
              <Tooltip content="Receives emails from the inbound webhook">
                <Mail className="size-3.5" />
              </Tooltip>
            )}
            {inbox.autoAssign && team.length > 0 && (
              <Tooltip content="New inquiries rotate between the team">
                <Shuffle className="size-3.5" />
              </Tooltip>
            )}
            <ArrowRight className="size-4 text-navy-400 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </Link>
      {canManage && (
        <span className="absolute top-3 right-3 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
          <IconButton icon={Settings2} label={`${inbox.name} settings`} size="sm" variant="secondary" onClick={() => onSettings(inbox)} />
        </span>
      )}
    </Card>
  );
}

export default function InquiriesOverviewPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { inboxes, inboxesLoaded, stats, list, loadings } = useSelector((s) => s.inquiries);
  const ticketStats = useSelector((s) => s.support.stats);
  const canCreate = usePermission('inquiries:create');
  const canManage = usePermission('inquiries:manage');
  const canSupport = usePermission('support:read');
  const [creating, setCreating] = useState(false);
  const [settings, setSettings] = useState(null); // inbox | 'new' | null

  useEffect(() => {
    dispatch(getInboxesAsyncThunk());
    dispatch(getInquiryStatsAsyncThunk());
    dispatch(getInquiriesAsyncThunk({ assigneeId: 'me', status: 'open', sortBy: 'followUpAt:asc', limit: 8 }));
    if (canSupport) dispatch(getTicketStatsAsyncThunk());
  }, [dispatch, canSupport]);

  const columns = [
    { key: 'priority', header: 'Priority', className: 'w-24', cell: (q) => <PriorityBadge value={q.priority} size="sm" /> },
    {
      key: 'subject',
      header: 'Inquiry',
      cell: (q) => (
        <div className="min-w-0 max-w-[420px]">
          <p className="truncate font-medium text-ink">{q.subject}</p>
          <p className="flex items-center gap-1.5 truncate text-[12.5px] text-muted">
            <ChannelIcon channel={q.channel} className="size-3" />
            <span className="font-medium text-navy-600 tabular">{q.reference}</span> · {q.contact ? `${q.contact.firstName} ${q.contact.lastName || ''}` : '—'}
          </p>
        </div>
      ),
    },
    { key: 'inbox', header: 'Inbox', cell: (q) => <span className="flex items-center gap-2 whitespace-nowrap text-navy-700"><InboxTile inbox={q.inbox} size="sm" />{q.inbox?.name}</span> },
    { key: 'status', header: 'Status', cell: (q) => <OptionBadge list="inquiryStatuses" value={q.status} /> },
    { key: 'followUpAt', header: 'Follow up', cell: (q) => <FollowUpText value={q.followUpAt} className="text-[13px]" /> },
    { key: 'lastMessageAt', header: 'Updated', cell: (q) => <span className="whitespace-nowrap text-[13px] text-navy-600">{relativeTime(q.lastMessageAt)}</span> },
  ];

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Workspace' }, { label: 'Inquiries' }]}
        title="Inquiry inbox"
        description="Each kind of inquiry has its own inbox and team. Open one to work its queue."
        actions={
          <div className="flex flex-wrap gap-2">
            {canManage && (
              <Button variant="secondary" icon={Plus} onClick={() => setSettings('new')}>
                New inbox
              </Button>
            )}
            {canCreate && (
              <Button variant="accent" icon={Inbox} onClick={() => setCreating(true)}>
                New inquiry
              </Button>
            )}
          </div>
        }
      />

      <div className="mb-6 grid animate-slide-up grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Open inquiries" value={stats?.open ?? '–'} icon={Inbox} accent="navy" loading={!stats} hint={stats ? `${stats.byStatus?.new || 0} new` : undefined} />
        <StatCard label="Assigned to me" value={stats?.mine ?? '–'} icon={UserRound} accent="accent" loading={!stats} hint="Open" />
        <StatCard label="Unassigned" value={stats?.unassigned ?? '–'} icon={UserX} accent="mist" loading={!stats} hint="Across all inboxes" />
        <StatCard label="Follow-ups due" value={stats?.followUpDue ?? '–'} icon={AlarmClock} accent="mist" loading={!stats} hint="Date has passed" />
      </div>

      <section className="mb-8 animate-slide-up">
        <h2 className="mb-3 text-[15px] font-semibold">Inboxes</h2>
        {!inboxesLoaded ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-56 rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {inboxes.map((b) => (
              <InboxCard key={b.id} inbox={b} canManage={canManage} onSettings={setSettings} />
            ))}
            {canSupport && (
              <Card className="group transition-all duration-200 hover:-translate-y-0.5 hover:shadow-pop">
                <Link to="/support" className="flex h-full flex-col p-5 focus-visible:outline-none">
                  <div className="flex items-start gap-3">
                    <InboxTile inbox={{ color: 'rose' }} icon={LifeBuoy} />
                    <div className="min-w-0">
                      <p className="font-display text-[15.5px] leading-snug font-semibold text-ink">Support tickets</p>
                      <p className="mt-0.5 text-[12.5px] text-muted">Problems with a product someone already owns. Handled in the support queue.</p>
                    </div>
                  </div>
                  <div className="mt-5 grid grid-cols-4 gap-2 border-y border-line py-3.5">
                    <Count label="Open" value={ticketStats?.open ?? 0} />
                    <Count label="Unassigned" value={ticketStats?.unassigned ?? 0} tone="text-amber-600" />
                    <Count label="Urgent" value={ticketStats?.urgent ?? 0} tone="text-danger-600" />
                    <Count label="Mine" value={ticketStats?.mine ?? 0} />
                  </div>
                  <p className="mt-3.5 flex items-center justify-between text-xs text-muted">
                    <Badge size="sm">Separate queue</Badge>
                    <ArrowRight className="size-4 text-navy-400 transition-transform group-hover:translate-x-0.5" />
                  </p>
                </Link>
              </Card>
            )}
          </div>
        )}
      </section>

      <Card className="animate-slide-up">
        <CardHeader icon={UserRound} title="My open inquiries" description="Everything assigned to you across inboxes, soonest follow-up first" />
        <DataTable
          columns={columns}
          rows={list.results}
          loading={loadings.getInquiries}
          onRowClick={(q) => navigate(inquiryPath(q))}
          skeletonRows={3}
          empty={<EmptyState icon={Inbox} title="Nothing assigned to you" description="New inquiries in your inboxes will show up here." compact />}
        />
      </Card>

      <NewInquiryDrawer open={creating} onClose={() => setCreating(false)} onCreated={(q) => navigate(inquiryPath(q))} />
      <InboxSettingsDrawer
        open={!!settings}
        inbox={settings === 'new' ? null : settings}
        onClose={() => setSettings(null)}
        onCreated={(b) => navigate(`/inquiries/${b.key}`)}
      />
    </div>
  );
}
