import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, Info, MoreHorizontal, Pencil, ShoppingBag, Trash2, TrendingUp, UserCheck } from 'lucide-react';
import { Button, Card, ConfirmDialog, Dropdown, DropdownItem, EmptyState, Field, IconButton, Input, Modal, ModalBody, ModalFooter, PageHeader, Select, Skeleton } from '@/components/ui';
import { BrandBadge, ContactCard, ConversationThread, MessageComposer, OptionBadge, PriorityBadge, RecordTimeline, StaffSelect, brandDot, personName, replyAllCc } from '@/components/records';
import {
  addInquiryMessageAsyncThunk,
  assignInquiryAsyncThunk,
  clearCurrentInquiry,
  deleteInquiryAsyncThunk,
  getInboxesAsyncThunk,
  getInquiryActivityAsyncThunk,
  getInquiryAsyncThunk,
  setInquiryStatusAsyncThunk,
  updateInquiryAsyncThunk,
} from '@/redux/pagesSlices/inquirySlice';
import { usePermission } from '@/hooks/usePermission';
import { ApiRequests } from '@/service/ApiRequests';
import { optionLabel, useOptions } from '@/hooks/useOptions';
import { formatResponseTime, relativeTime } from '@/utils/format';
import { FOLLOW_UP_PRESETS, FollowUpPicker } from './components/FollowUp';
import { InboxTile } from './components/inboxLook';
import OrderFormDrawer from '@/pages/orders/components/OrderFormDrawer';
import NewDealDrawer from '@/pages/sales/components/NewDealDrawer';
import { ChannelIcon } from './components/InquiryBits';

function EditDetailsDialog({ inquiry, open, onClose }) {
  const dispatch = useDispatch();
  const brands = useOptions('brands');
  const saving = useSelector((s) => s.inquiries.loadings.updateInquiry);
  const [form, setForm] = useState({});
  useEffect(() => {
    if (open) setForm({ subject: inquiry.subject, brand: inquiry.brand || '', productName: inquiry.productName || '', orderNumber: inquiry.orderNumber || '' });
  }, [open, inquiry]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const save = async (e) => {
    e.preventDefault();
    const r = await dispatch(updateInquiryAsyncThunk({ id: inquiry.id, subject: form.subject, brand: form.brand || null, productName: form.productName, orderNumber: form.orderNumber }));
    if (!r.error) onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Edit inquiry details" icon={Pencil}>
      <form onSubmit={save}>
        <ModalBody className="space-y-4">
          <Field label="Subject" required>
            <Input value={form.subject || ''} onChange={(e) => set({ subject: e.target.value })} data-autofocus />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Brand">
              <Select value={form.brand} onChange={(v) => set({ brand: v })} options={[{ value: '', label: 'Not product-specific' }, ...brands.map((b) => ({ ...b, dot: brandDot(b.value) }))]} />
            </Field>
            <Field label="Product" optional>
              <Input value={form.productName || ''} onChange={(e) => set({ productName: e.target.value })} />
            </Field>
            <Field label="Order number" optional className="sm:col-span-2">
              <Input value={form.orderNumber || ''} onChange={(e) => set({ orderNumber: e.target.value })} placeholder="e.g. KH-10042" />
            </Field>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving} disabled={(form.subject || '').trim().length < 3}>
            Save
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

/** Reply / note composer with "follow up" in the same step. */
function Composer({ inquiry }) {
  const dispatch = useDispatch();
  const statuses = useOptions('inquiryStatuses');
  const sending = useSelector((s) => s.inquiries.loadings.addInquiryMessage);
  const [followUp, setFollowUp] = useState('');
  return (
    <MessageComposer
      record={inquiry}
      statuses={statuses}
      sending={sending}
      copies
      suggestedCc={replyAllCc(inquiry.messages, inquiry.contact?.email)}
      onSend={async (body) => {
        const preset = FOLLOW_UP_PRESETS.find((p) => p.value === followUp);
        const r = await dispatch(addInquiryMessageAsyncThunk({ id: inquiry.id, ...body, ...(preset && { followUpAt: preset.date().toISOString() }), ...(followUp === 'clear' && { followUpAt: null }) }));
        if (!r.error) setFollowUp('');
        return r;
      }}
      extra={
        <Select
          size="sm"
          className="w-44"
          aria-label="Follow up"
          value={followUp}
          onChange={setFollowUp}
          options={[
            { value: '', label: inquiry.followUpAt ? 'Keep follow-up' : 'No follow-up' },
            ...FOLLOW_UP_PRESETS.map(({ value, label }) => ({ value, label: `Follow up ${label.toLowerCase()}` })),
            ...(inquiry.followUpAt ? [{ value: 'clear', label: 'Clear follow-up' }] : []),
          ]}
        />
      }
    />
  );
}

const Prop = ({ label, children }) => (
  <div className="space-y-1.5">
    <p className="text-xs font-medium text-muted">{label}</p>
    {children}
  </div>
);

export default function InquiryPage() {
  const { inboxKey, inquiryId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const me = useSelector((s) => s.auth.user);
  const { current: inquiry, activity, inboxes, loadings, errors } = useSelector((s) => s.inquiries);
  const statuses = useOptions('inquiryStatuses');
  const priorities = useOptions('ticketPriorities');
  const channels = useOptions('inquiryChannels');
  const canUpdate = usePermission('inquiries:update');
  const canAssign = usePermission('inquiries:assign');
  const canDelete = usePermission('inquiries:delete');
  const canCreateOrder = usePermission('orders:create');
  const canSeeDeals = usePermission('sales:read');
  const canCreateDeal = usePermission('sales:create');
  const [ordering, setOrdering] = useState(false);
  const [converting, setConverting] = useState(false);
  const [deal, setDeal] = useState(undefined); // undefined = not loaded, null = none
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    dispatch(getInquiryAsyncThunk(inquiryId));
    return () => dispatch(clearCurrentInquiry());
  }, [dispatch, inquiryId]);

  // the sales deal this inquiry is on (only deals this person can see)
  useEffect(() => {
    if (!canSeeDeals) return undefined;
    let live = true;
    setDeal(undefined);
    ApiRequests.getDeals({ inquiryId, limit: 1 })
      .then(({ data }) => live && setDeal(data.results[0] || null))
      .catch(() => live && setDeal(null));
    return () => {
      live = false;
    };
  }, [canSeeDeals, inquiryId]);

  const updatedAt = inquiry?.updatedAt;
  const messageCount = inquiry?.messages?.length;
  useEffect(() => {
    if (inquiryId) dispatch(getInquiryActivityAsyncThunk(inquiryId));
  }, [dispatch, inquiryId, updatedAt, messageCount]);

  const ready = inquiry && inquiry.id === inquiryId && inquiry.messages;

  // moved to another inbox (or opened from search) → keep the URL in step
  useEffect(() => {
    if (ready && inquiry.inbox?.key && inquiry.inbox.key !== inboxKey) navigate(`/inquiries/${inquiry.inbox.key}/${inquiry.id}`, { replace: true });
  }, [ready, inquiry?.inbox?.key, inboxKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready) {
    if (errors.getInquiry) {
      return (
        <Card className="mt-6">
          <EmptyState icon={Info} title="Inquiry not found" description="It may have been deleted." action={<Button variant="secondary" onClick={() => navigate(`/inquiries/${inboxKey}`)}>Back to the inbox</Button>} />
        </Card>
      );
    }
    return (
      <div className="space-y-4 pt-2">
        <Skeleton className="h-8 w-1/2" />
        <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
          <Skeleton className="h-[480px] w-full rounded-2xl" />
          <Skeleton className="h-[480px] w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  const field = (key) => (value) => dispatch(updateInquiryAsyncThunk({ id: inquiry.id, [key]: value }));
  const refreshCounts = () => dispatch(getInboxesAsyncThunk());
  const setStatus = async (status) => {
    await dispatch(setInquiryStatusAsyncThunk({ id: inquiry.id, status }));
    refreshCounts();
  };
  const assign = async (assigneeId) => {
    await dispatch(assignInquiryAsyncThunk({ id: inquiry.id, assigneeId }));
    refreshCounts();
  };
  const closed = ['resolved', 'closed', 'spam'].includes(inquiry.status);

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Inquiries', to: '/inquiries' }, { label: inquiry.inbox?.name, to: `/inquiries/${inquiry.inbox?.key}` }, { label: inquiry.reference }]}
        title={inquiry.subject}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-navy-700 tabular">{inquiry.reference}</span>·<OptionBadge list="inquiryStatuses" value={inquiry.status} />
            <PriorityBadge value={inquiry.priority} size="sm" />·
            <span className="inline-flex items-center gap-1">
              <ChannelIcon channel={inquiry.channel} /> {optionLabel(channels, inquiry.channel)}
            </span>
            · opened {relativeTime(inquiry.createdAt)}
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Link to={`/inquiries/${inquiry.inbox?.key}`} className="hidden sm:block">
              <Button variant="secondary" icon={ArrowLeft}>
                Inbox
              </Button>
            </Link>
            {canUpdate && !closed && (
              <Button variant="primary" onClick={() => setStatus('resolved')} loading={loadings.setInquiryStatus}>
                Resolve
              </Button>
            )}
            {canUpdate && closed && (
              <Button variant="secondary" onClick={() => setStatus('open')} loading={loadings.setInquiryStatus}>
                Reopen
              </Button>
            )}
            {(canUpdate || canDelete || canCreateOrder || canCreateDeal) && (
              <Dropdown label="Inquiry actions" trigger={<IconButton icon={MoreHorizontal} label="Inquiry actions" variant="secondary" />}>
                {canCreateDeal && deal === null && <DropdownItem icon={TrendingUp} onSelect={() => setConverting(true)} description="A real sales opportunity: track it in the pipeline">Convert to deal</DropdownItem>}
                {canCreateOrder && <DropdownItem icon={ShoppingBag} onSelect={() => setOrdering(true)} description="The customer is buying: record the sale">Create order</DropdownItem>}
                {canUpdate && <DropdownItem icon={Pencil} onSelect={() => setEditing(true)}>Edit subject, product & order</DropdownItem>}
                {canUpdate && inquiry.status !== 'spam' && <DropdownItem icon={Ban} onSelect={() => setStatus('spam')}>Mark as spam</DropdownItem>}
                {canDelete && <DropdownItem icon={Trash2} danger onSelect={() => setDeleting(true)}>Delete inquiry</DropdownItem>}
              </Dropdown>
            )}
          </div>
        }
      />

      <div className="grid animate-slide-up gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Card className="flex min-h-[560px] flex-col overflow-hidden">
          <div className="max-h-[calc(100vh-340px)] min-h-[320px] flex-1 overflow-y-auto">
            <ConversationThread messages={inquiry.messages} contact={inquiry.contact} loadAttachment={(a) => ApiRequests.getInquiryAttachment(inquiry.id, a.id)} />
          </div>
          {canUpdate ? <Composer inquiry={inquiry} /> : <p className="border-t border-line px-5 py-3 text-xs text-muted">You have read-only access to inquiries.</p>}
        </Card>

        <aside className="space-y-4">
          <Card className="space-y-4 p-4">
            <Prop label="Status">
              <Select value={inquiry.status} disabled={!canUpdate} onChange={setStatus} options={statuses} aria-label="Status" />
            </Prop>
            <Prop label="Assignee">
              {canAssign ? (
                <StaffSelect permission="inquiries:update" aria-label="Assignee" value={inquiry.assigneeId} onChange={assign} />
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-medium text-ink">{inquiry.assignee ? personName(inquiry.assignee) : <span className="text-amber-700">Unassigned</span>}</span>
                  {canUpdate && !inquiry.assigneeId && (
                    <Button size="sm" variant="secondary" icon={UserCheck} onClick={() => assign(me.id)}>
                      Take it
                    </Button>
                  )}
                </div>
              )}
              {canAssign && !inquiry.assigneeId && (
                <button type="button" className="cursor-pointer text-xs font-medium text-navy-600 hover:text-ink hover:underline" onClick={() => assign(me.id)}>
                  Assign to me
                </button>
              )}
            </Prop>
            <Prop label="Follow up">
              <FollowUpPicker value={inquiry.followUpAt} disabled={!canUpdate || closed} onChange={field('followUpAt')} />
            </Prop>
            <Prop label="Priority">
              <Select size="sm" value={inquiry.priority} disabled={!canUpdate} onChange={field('priority')} options={priorities} aria-label="Priority" />
            </Prop>
            <Prop label="Inbox">
              <Select
                size="sm"
                value={inquiry.inbox?.key}
                disabled={!canUpdate}
                onChange={async (key) => {
                  const r = await dispatch(updateInquiryAsyncThunk({ id: inquiry.id, inbox: key }));
                  if (!r.error) refreshCounts();
                }}
                options={inboxes.map((b) => ({ value: b.key, label: b.name }))}
                renderValue={() => (
                  <span className="flex items-center gap-2">
                    <InboxTile inbox={inquiry.inbox} size="sm" className="size-5 rounded-md [&_svg]:size-3" />
                    {inquiry.inbox?.name}
                  </span>
                )}
                aria-label="Move to inbox"
              />
            </Prop>
            <Prop label="Product">{inquiry.brand ? <BrandBadge value={inquiry.brand} product={inquiry.productName} /> : <span className="text-[13px] text-subtle">{inquiry.productName || 'Not product-specific'}</span>}</Prop>
            {inquiry.orderNumber && (
              <Prop label="Order">
                <span className="font-mono text-[13px] text-ink">{inquiry.orderNumber}</span>
              </Prop>
            )}
            <dl className="grid grid-cols-2 gap-3 border-t border-line pt-3 text-xs">
              <div>
                <dt className="text-muted">First response</dt>
                <dd className="mt-0.5 font-medium text-ink">{inquiry.firstResponseAt ? formatResponseTime(Math.round((new Date(inquiry.firstResponseAt) - new Date(inquiry.createdAt)) / 60000)) : 'Waiting'}</dd>
              </div>
              <div>
                <dt className="text-muted">{inquiry.resolvedAt ? 'Resolved' : 'Last activity'}</dt>
                <dd className="mt-0.5 font-medium text-ink">{relativeTime(inquiry.resolvedAt || inquiry.lastMessageAt)}</dd>
              </div>
            </dl>
          </Card>

          <ContactCard
            contact={inquiry.contact}
            footer={
              inquiry.otherInquiries?.length ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted">Other inquiries from this customer</p>
                  {inquiry.otherInquiries.map((q) => (
                    <Link key={q.id} to={`/inquiries/${q.inbox?.key}/${q.id}`} className="flex items-center gap-2 rounded-md px-1 py-1 text-[12.5px] hover:bg-mist-100">
                      <span className="shrink-0 font-medium text-navy-500 tabular">INQ-{String(q.number).padStart(4, '0')}</span>
                      <span className="min-w-0 flex-1 truncate text-ink">{q.subject}</span>
                      <OptionBadge list="inquiryStatuses" value={q.status} size="sm" />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted">First inquiry from this customer</p>
              )
            }
          />

          {canSeeDeals && deal !== undefined && (deal || canCreateDeal) && (
            <Card className="p-4">
              <p className="mb-2 text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase">Sales deal</p>
              {deal ? (
                <Link to={`/sales/${deal.id}`} className="flex items-center gap-2 rounded-md px-1 py-1 text-[13px] hover:bg-mist-100">
                  <TrendingUp className="size-4 shrink-0 text-navy-400" />
                  <span className="min-w-0 flex-1 truncate font-medium text-ink">
                    {deal.reference} · {deal.title}
                  </span>
                  <OptionBadge list="dealStages" value={deal.stage} size="sm" />
                </Link>
              ) : (
                <Button size="sm" variant="secondary" icon={TrendingUp} onClick={() => setConverting(true)} className="w-full">
                  Convert to deal
                </Button>
              )}
            </Card>
          )}

          <Card className="p-4">
            <p className="mb-3 text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase">History</p>
            <RecordTimeline items={activity.slice(0, 8)} loading={loadings.getInquiryActivity && !activity.length} />
          </Card>
        </aside>
      </div>

      <EditDetailsDialog inquiry={inquiry} open={editing} onClose={() => setEditing(false)} />
      {canCreateDeal && (
        <NewDealDrawer
          open={converting}
          onClose={() => setConverting(false)}
          defaults={{ contact: inquiry.contact, inquiry: { id: inquiry.id, reference: inquiry.reference }, brand: inquiry.brand || '', title: inquiry.subject, source: inquiry.channel === 'web' ? 'website' : inquiry.channel === 'phone' ? 'phone' : inquiry.channel === 'email' ? 'email' : 'manual' }}
          onCreated={(d) => navigate(`/sales/${d.id}`)}
        />
      )}
      {canCreateOrder && (
        <OrderFormDrawer
          open={ordering}
          onClose={() => setOrdering(false)}
          defaults={{ contact: inquiry.contact, inquiry: { id: inquiry.id, reference: inquiry.reference }, brand: inquiry.brand || '', productName: inquiry.productName || '' }}
          onSaved={(o) => navigate(`/orders/${o.id}`)}
        />
      )}
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title={`Delete ${inquiry.reference}?`}
        description="The inquiry and its whole conversation are removed permanently. Closing it keeps the history instead."
        confirmLabel="Delete permanently"
        confirmText={inquiry.reference}
        loading={loadings.deleteInquiry}
        onConfirm={async () => {
          const r = await dispatch(deleteInquiryAsyncThunk(inquiry.id));
          if (!r.error) {
            refreshCounts();
            navigate(`/inquiries/${inquiry.inbox?.key}`);
          }
        }}
      />
    </div>
  );
}
