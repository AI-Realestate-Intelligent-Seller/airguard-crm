import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Info, MoreHorizontal, Pencil, Trash2, UserCheck } from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  Dropdown,
  DropdownItem,
  EmptyState,
  Field,
  IconButton,
  Input,
  Modal,
  ModalBody,
  ModalFooter,
  PageHeader,
  Select,
  Skeleton,
} from '@/components/ui';
import { BrandBadge, ContactCard, ConversationThread, MessageComposer, OptionBadge, PriorityBadge, RecordTimeline, StaffSelect, brandDot, personName } from '@/components/records';
import {
  addTicketMessageAsyncThunk,
  assignTicketAsyncThunk,
  clearCurrentTicket,
  deleteTicketAsyncThunk,
  getTicketActivityAsyncThunk,
  getTicketAsyncThunk,
  setTicketStatusAsyncThunk,
  updateTicketAsyncThunk,
} from '@/redux/pagesSlices/supportSlice';
import { usePermission } from '@/hooks/usePermission';
import { optionLabel, useOptions } from '@/hooks/useOptions';
import { formatResponseTime, relativeTime } from '@/utils/format';

function Composer({ ticket }) {
  const dispatch = useDispatch();
  const statuses = useOptions('ticketStatuses');
  const sending = useSelector((s) => s.support.loadings.addTicketMessage);
  return <MessageComposer record={ticket} statuses={statuses} sending={sending} onSend={(body) => dispatch(addTicketMessageAsyncThunk({ id: ticket.id, ...body }))} />;
}

function EditTicketDialog({ ticket, open, onClose }) {
  const dispatch = useDispatch();
  const brands = useOptions('brands');
  const saving = useSelector((s) => s.support.loadings.updateTicket);
  const [form, setForm] = useState({});
  useEffect(() => {
    if (open) setForm({ subject: ticket.subject, brand: ticket.brand || '', productName: ticket.productName || '' });
  }, [open, ticket]);
  const save = async (e) => {
    e.preventDefault();
    const result = await dispatch(updateTicketAsyncThunk({ id: ticket.id, subject: form.subject, brand: form.brand || null, productName: form.productName }));
    if (!result.error) onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Edit ticket" icon={Pencil}>
      <form onSubmit={save}>
        <ModalBody className="space-y-4">
          <Field label="Subject" required>
            <Input value={form.subject || ''} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} data-autofocus />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Brand">
              <Select value={form.brand} onChange={(v) => setForm((f) => ({ ...f, brand: v }))} options={[{ value: '', label: 'Not product-specific' }, ...brands.map((b) => ({ ...b, dot: brandDot(b.value) }))]} />
            </Field>
            <Field label="Product" optional>
              <Input value={form.productName || ''} onChange={(e) => setForm((f) => ({ ...f, productName: e.target.value }))} />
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

const Prop = ({ label, children }) => (
  <div className="space-y-1.5">
    <p className="text-xs font-medium text-muted">{label}</p>
    {children}
  </div>
);

export default function TicketPage() {
  const { ticketId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const me = useSelector((s) => s.auth.user);
  const { current: ticket, activity, loadings, errors } = useSelector((s) => s.support);
  const statuses = useOptions('ticketStatuses');
  const priorities = useOptions('ticketPriorities');
  const categories = useOptions('ticketCategories');
  const channels = useOptions('ticketChannels');
  const canUpdate = usePermission('support:update');
  const canAssign = usePermission('support:assign');
  const canDelete = usePermission('support:delete');
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    dispatch(getTicketAsyncThunk(ticketId));
    return () => dispatch(clearCurrentTicket());
  }, [dispatch, ticketId]);

  const updatedAt = ticket?.updatedAt;
  const messageCount = ticket?.messages?.length;
  useEffect(() => {
    if (ticketId) dispatch(getTicketActivityAsyncThunk(ticketId));
  }, [dispatch, ticketId, updatedAt, messageCount]);

  const ready = ticket && ticket.id === ticketId;

  if (!ready) {
    if (errors.getTicket) {
      return (
        <Card className="mt-6">
          <EmptyState icon={Info} title="Ticket not found" description="It may have been deleted." action={<Button variant="secondary" onClick={() => navigate('/support')}>Back to support</Button>} />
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

  const field = (key) => (value) => dispatch(updateTicketAsyncThunk({ id: ticket.id, [key]: value }));
  const closed = ['resolved', 'closed'].includes(ticket.status);

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Customer support', to: '/support' }, { label: ticket.reference }]}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="min-w-0">{ticket.subject}</span>
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-navy-700 tabular">{ticket.reference}</span>·<OptionBadge list="ticketStatuses" value={ticket.status} />
            <PriorityBadge value={ticket.priority} size="sm" />· opened {relativeTime(ticket.createdAt)} via {optionLabel(channels, ticket.channel).toLowerCase()}
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Link to="/support" className="hidden sm:block">
              <Button variant="secondary" icon={ArrowLeft}>
                Queue
              </Button>
            </Link>
            {canUpdate && !closed && (
              <Button variant="primary" onClick={() => dispatch(setTicketStatusAsyncThunk({ id: ticket.id, status: 'resolved' }))} loading={loadings.setTicketStatus}>
                Resolve
              </Button>
            )}
            {canUpdate && closed && (
              <Button variant="secondary" onClick={() => dispatch(setTicketStatusAsyncThunk({ id: ticket.id, status: 'open' }))} loading={loadings.setTicketStatus}>
                Reopen
              </Button>
            )}
            {(canUpdate || canDelete) && (
              <Dropdown label="Ticket actions" trigger={<IconButton icon={MoreHorizontal} label="Ticket actions" variant="secondary" />}>
                {canUpdate && <DropdownItem icon={Pencil} onSelect={() => setEditing(true)}>Edit subject & product</DropdownItem>}
                {canDelete && <DropdownItem icon={Trash2} danger onSelect={() => setDeleting(true)}>Delete ticket</DropdownItem>}
              </Dropdown>
            )}
          </div>
        }
      />

      <div className="grid animate-slide-up gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Card className="flex min-h-[560px] flex-col overflow-hidden">
          <div className="max-h-[calc(100vh-340px)] min-h-[320px] flex-1 overflow-y-auto">
            <ConversationThread messages={ticket.messages} contact={ticket.contact} />
          </div>
          {canUpdate ? <Composer ticket={ticket} /> : <p className="border-t border-line px-5 py-3 text-xs text-muted">You have read-only access to support tickets.</p>}
        </Card>

        <aside className="space-y-4">
          <Card className="space-y-4 p-4">
            <Prop label="Status">
              <Select value={ticket.status} disabled={!canUpdate} onChange={(status) => dispatch(setTicketStatusAsyncThunk({ id: ticket.id, status }))} options={statuses} aria-label="Status" />
            </Prop>
            <Prop label="Assignee">
              {canAssign ? (
                <StaffSelect permission="support:read" aria-label="Assignee" value={ticket.assigneeId} onChange={(assigneeId) => dispatch(assignTicketAsyncThunk({ id: ticket.id, assigneeId }))} />
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-medium text-ink">{ticket.assignee ? personName(ticket.assignee) : <span className="text-subtle italic">Unassigned</span>}</span>
                  {canUpdate && !ticket.assigneeId && (
                    <Button size="sm" variant="secondary" icon={UserCheck} onClick={() => dispatch(assignTicketAsyncThunk({ id: ticket.id, assigneeId: me.id }))}>
                      Take it
                    </Button>
                  )}
                </div>
              )}
              {canAssign && !ticket.assigneeId && (
                <button type="button" className="cursor-pointer text-xs font-medium text-navy-600 hover:text-ink hover:underline" onClick={() => dispatch(assignTicketAsyncThunk({ id: ticket.id, assigneeId: me.id }))}>
                  Assign to me
                </button>
              )}
            </Prop>
            <div className="grid grid-cols-2 gap-3">
              <Prop label="Priority">
                <Select size="sm" value={ticket.priority} disabled={!canUpdate} onChange={field('priority')} options={priorities} aria-label="Priority" />
              </Prop>
              <Prop label="Topic">
                <Select size="sm" value={ticket.category} disabled={!canUpdate} onChange={field('category')} options={categories} aria-label="Topic" />
              </Prop>
            </div>
            <Prop label="Product">{ticket.brand ? <BrandBadge value={ticket.brand} product={ticket.productName} /> : <span className="text-[13px] text-subtle">Not product-specific</span>}</Prop>
            <dl className="grid grid-cols-2 gap-3 border-t border-line pt-3 text-xs">
              <div>
                <dt className="text-muted">First response</dt>
                <dd className="mt-0.5 font-medium text-ink">{ticket.firstResponseAt ? formatResponseTime(Math.round((new Date(ticket.firstResponseAt) - new Date(ticket.createdAt)) / 60000)) : 'Waiting'}</dd>
              </div>
              <div>
                <dt className="text-muted">{ticket.resolvedAt ? 'Resolved' : 'Last activity'}</dt>
                <dd className="mt-0.5 font-medium text-ink">{relativeTime(ticket.resolvedAt || ticket.lastMessageAt)}</dd>
              </div>
            </dl>
          </Card>

          <ContactCard
            contact={ticket.contact}
            footer={
              ticket.otherTickets?.length ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted">Other tickets from this customer</p>
                  {ticket.otherTickets.map((t) => (
                    <Link key={t.id} to={`/support/${t.id}`} className="flex items-center gap-2 rounded-md px-1 py-1 text-[12.5px] hover:bg-mist-100">
                      <span className="shrink-0 font-medium text-navy-500 tabular">TCK-{String(t.number).padStart(4, '0')}</span>
                      <span className="min-w-0 flex-1 truncate text-ink">{t.subject}</span>
                      <OptionBadge list="ticketStatuses" value={t.status} size="sm" />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted">First ticket from this customer</p>
              )
            }
          />

          <Card className="p-4">
            <p className="mb-3 text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase">History</p>
            <RecordTimeline items={activity.slice(0, 8)} loading={loadings.getTicketActivity && !activity.length} />
          </Card>
        </aside>
      </div>

      <EditTicketDialog ticket={ticket} open={editing} onClose={() => setEditing(false)} />
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title={`Delete ${ticket.reference}?`}
        description="The ticket and its whole conversation are removed permanently. Closing it keeps the history instead."
        confirmLabel="Delete permanently"
        confirmText={ticket.reference}
        loading={loadings.deleteTicket}
        onConfirm={async () => {
          const r = await dispatch(deleteTicketAsyncThunk(ticket.id));
          if (!r.error) navigate('/support');
        }}
      />
    </div>
  );
}
