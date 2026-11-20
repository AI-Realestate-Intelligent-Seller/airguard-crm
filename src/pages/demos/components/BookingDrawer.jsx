import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CalendarClock, CheckCircle2, Clock, ExternalLink, Globe2, MapPin, MessageSquareQuote, MoreHorizontal, Phone, ShoppingBag, UserCheck, Video } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, DescriptionList, Drawer, Dropdown, IconButton, Skeleton, Textarea } from '@/components/ui';
import { BrandBadge, OptionBadge, RecordTimeline, StaffSelect } from '@/components/records';
import BookingMembers from './BookingMembers';
import OrderFormDrawer from '@/pages/orders/components/OrderFormDrawer';
import { usePermission } from '@/hooks/usePermission';
import {
  assignBookingAsyncThunk,
  clearCurrentBooking,
  getBookingActivityAsyncThunk,
  getBookingAsyncThunk,
  updateBookingAsyncThunk,
} from '@/redux/pagesSlices/bookingSlice';
import { optionLabel, useOptions } from '@/hooks/useOptions';
import { formatDate, formatDateTime, formatDuration, relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';

const typeIcons = { virtual: Video, in_person: MapPin, phone: Phone };
const isUrl = (v) => /^https?:\/\//i.test(v || '');

/** Requested → Scheduled → Completed, with the off-ramps shown in place of the last step. */
function Progress({ status }) {
  const steps = [
    { key: 'requested', label: 'Requested' },
    { key: 'scheduled', label: 'Scheduled' },
    status === 'no_show' ? { key: 'no_show', label: 'No-show', tone: 'amber' } : status === 'cancelled' ? { key: 'cancelled', label: 'Cancelled', tone: 'slate' } : { key: 'completed', label: 'Completed' },
  ];
  const reached = { requested: 0, scheduled: 1, completed: 2, no_show: 2, cancelled: 2 }[status] ?? 0;
  return (
    <ol className="flex items-center gap-2" aria-label="Demo progress">
      {steps.map((s, i) => {
        const done = i <= reached;
        const off = s.tone && i === reached;
        return (
          <li key={s.key} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                off ? (s.tone === 'amber' ? 'bg-amber-500 text-white' : 'bg-navy-300 text-white') : done ? 'bg-navy-900 text-white' : 'bg-mist-200 text-navy-500'
              )}
            >
              {done && !off ? <CheckCircle2 className="size-3.5" /> : i + 1}
            </span>
            <span className={cn('text-xs font-medium whitespace-nowrap', done ? 'text-ink' : 'text-subtle')}>{s.label}</span>
            {i < steps.length - 1 && <span className={cn('h-px flex-1', i < reached ? 'bg-navy-900' : 'bg-line-strong')} />}
          </li>
        );
      })}
    </ol>
  );
}

function SlotCard({ booking }) {
  const d = booking.scheduledAt ? new Date(booking.scheduledAt) : null;
  const TypeIcon = typeIcons[booking.type] || CalendarClock;
  if (!d) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-aqua-300 bg-aqua-50/50 px-4 py-3">
        <CalendarClock className="size-5 text-aqua-600" />
        <div className="min-w-0 text-[13px]">
          <p className="font-semibold text-ink">Not scheduled yet</p>
          <p className="text-muted">
            {booking.preferredDate || booking.preferredTime
              ? `Prefers ${[booking.preferredDate && formatDate(booking.preferredDate), booking.preferredTime].filter(Boolean).join(' · ')}`
              : 'No preferred time given'}
          </p>
        </div>
      </div>
    );
  }
  const end = new Date(d.getTime() + booking.durationMinutes * 60000);
  const past = end < new Date();
  return (
    <div className="flex items-stretch gap-4 rounded-xl border border-line bg-surface-muted/60 p-3">
      <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-lg bg-navy-900 py-2 text-white">
        <span className="text-[10.5px] font-semibold tracking-wider text-aqua-300 uppercase">{d.toLocaleDateString(undefined, { month: 'short' })}</span>
        <span className="font-display text-2xl leading-none font-semibold">{d.getDate()}</span>
        <span className="mt-0.5 text-[10.5px] text-navy-200">{d.toLocaleDateString(undefined, { weekday: 'short' })}</span>
      </div>
      <div className="min-w-0 flex-1 py-0.5 text-[13px]">
        <p className="font-semibold text-ink">
          {d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} – {end.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
          <span className="ml-2 font-normal text-muted">({formatDuration(booking.durationMinutes)})</span>
        </p>
        <p className={cn('mt-0.5', past ? 'text-subtle' : 'font-medium text-brand-700')}>{relativeTime(d)}</p>
        <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-navy-700">
          <TypeIcon className="size-3.5 shrink-0 text-subtle" />
          {booking.location ? (
            isUrl(booking.location) ? (
              <a href={booking.location} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1 truncate text-navy-700 hover:text-ink hover:underline">
                <span className="truncate">{booking.location}</span> <ExternalLink className="size-3 shrink-0" />
              </a>
            ) : (
              <span className="truncate">{booking.location}</span>
            )
          ) : (
            <span className="text-subtle">No {booking.type === 'virtual' ? 'meeting link' : 'location'} yet</span>
          )}
        </p>
      </div>
    </div>
  );
}

function NotesEditor({ booking, canEdit }) {
  const dispatch = useDispatch();
  const saving = useSelector((s) => s.bookings.loadings.updateBooking);
  const [value, setValue] = useState(booking.notes || '');
  useEffect(() => setValue(booking.notes || ''), [booking.id, booking.notes]);
  const dirty = value !== (booking.notes || '');
  if (!canEdit) return booking.notes ? <p className="text-[13px] whitespace-pre-wrap text-navy-700">{booking.notes}</p> : <p className="text-[13px] text-subtle">No notes</p>;
  return (
    <div className="space-y-2">
      <Textarea rows={3} value={value} onChange={(e) => setValue(e.target.value)} placeholder="Add internal notes for the team…" aria-label="Internal notes" />
      {dirty && (
        <div className="flex animate-fade-in justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => setValue(booking.notes || '')}>
            Discard
          </Button>
          <Button size="sm" loading={saving} onClick={() => dispatch(updateBookingAsyncThunk({ id: booking.id, notes: value }))}>
            Save notes
          </Button>
        </div>
      )}
    </div>
  );
}

const Section = ({ title, children, action }) => (
  <section className="space-y-3">
    <div className="flex items-center justify-between">
      <h3 className="text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase">{title}</h3>
      {action}
    </div>
    {children}
  </section>
);

/** Booking details as a side sheet (opened with ?booking=<id>). */
export default function BookingDrawer({ bookingId, onClose, actions }) {
  const dispatch = useDispatch();
  const me = useSelector((s) => s.auth.user);
  const { current: booking, activity, loadings } = useSelector((s) => s.bookings);
  const types = useOptions('bookingTypes');
  const sources = useOptions('bookingSources');
  const navigate = useNavigate();
  const canCreateOrder = usePermission('orders:create');
  const [ordering, setOrdering] = useState(false);

  useEffect(() => {
    if (!bookingId) return undefined;
    dispatch(getBookingAsyncThunk(bookingId));
    dispatch(getBookingActivityAsyncThunk(bookingId));
    return () => dispatch(clearCurrentBooking());
  }, [dispatch, bookingId]);

  // refresh the history after any change to this booking
  const updatedAt = booking?.updatedAt;
  useEffect(() => {
    if (bookingId && updatedAt) dispatch(getBookingActivityAsyncThunk(bookingId));
  }, [dispatch, bookingId, updatedAt]);

  const ready = booking && booking.id === bookingId;
  const access = ready ? actions.access(booking) : {};

  const primary = ready && (
    <div className="flex flex-wrap gap-2">
      {booking.status === 'requested' && access.schedule && (
        <Button variant="accent" icon={CalendarClock} onClick={() => actions.open('schedule', booking)}>
          Schedule demo
        </Button>
      )}
      {booking.status === 'scheduled' && access.complete && (
        <Button variant="primary" icon={CheckCircle2} onClick={() => actions.open('complete', booking)}>
          Mark completed
        </Button>
      )}
      {booking.status === 'scheduled' && access.schedule && (
        <Button variant="secondary" icon={CalendarClock} onClick={() => actions.open('schedule', booking)}>
          Reschedule
        </Button>
      )}
      {['no_show', 'cancelled'].includes(booking.status) && access.schedule && (
        <Button variant="accent" icon={CalendarClock} onClick={() => actions.open('schedule', booking)}>
          Reschedule
        </Button>
      )}
      {canCreateOrder && ['scheduled', 'completed'].includes(booking.status) && (
        <Button variant={booking.status === 'completed' ? 'accent' : 'secondary'} icon={ShoppingBag} onClick={() => setOrdering(true)}>
          Create order
        </Button>
      )}
      {access.claim && booking.ownerId !== me?.id && (
        <Button variant="secondary" icon={UserCheck} onClick={() => actions.claim(booking)} loading={loadings.assignBooking}>
          Take ownership
        </Button>
      )}
    </div>
  );

  return (
    <Drawer
      open={!!bookingId}
      onClose={onClose}
      width="max-w-2xl"
      title={
        ready ? (
          <span className="flex flex-wrap items-center gap-2">
            Demo {booking.reference} <OptionBadge list="bookingStatuses" value={booking.status} />
          </span>
        ) : (
          'Demo booking'
        )
      }
      description={ready ? `Created ${formatDateTime(booking.createdAt)} · ${optionLabel(sources, booking.source)}` : undefined}
    >
      {!ready ? (
        <div className="space-y-4">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <div className="space-y-7">
          <Progress status={booking.status} />

          <div className="flex items-start justify-between gap-3">
            {primary}
            {actions.menuItems(booking, { includeView: false }).length > 0 && (
              <Dropdown label="More actions" trigger={<IconButton icon={MoreHorizontal} label="More actions" variant="secondary" />}>
                {actions.menuItems(booking, { includeView: false })}
              </Dropdown>
            )}
          </div>

          <div className="grid gap-6 md:grid-cols-[1fr_240px]">
            <div className="min-w-0 space-y-7">
              <Section title="When">
                <SlotCard booking={booking} />
              </Section>

              <Section title="Details">
                <DescriptionList
                  items={[
                    { label: 'Product', value: <BrandBadge value={booking.brand} product={booking.productName} /> },
                    { label: 'Demo type', value: optionLabel(types, booking.type) },
                    { label: 'Duration', value: formatDuration(booking.durationMinutes) },
                    { label: 'Logged by', value: booking.createdBy ? `${booking.createdBy.firstName} ${booking.createdBy.lastName || ''}` : booking.source === 'website' ? <span className="inline-flex items-center gap-1"><Globe2 className="size-3.5" /> Website form</span> : '—' },
                  ]}
                />
              </Section>

              {booking.customerMessage && (
                <Section title="From the customer">
                  <blockquote className="flex gap-2.5 rounded-xl bg-mist-100 px-4 py-3 text-[13px] leading-relaxed text-navy-800">
                    <MessageSquareQuote className="mt-0.5 size-4 shrink-0 text-mist-700" />
                    <span className="whitespace-pre-wrap">{booking.customerMessage}</span>
                  </blockquote>
                </Section>
              )}

              {(booking.outcome || booking.cancelReason) && (
                <Section title={booking.status === 'cancelled' ? 'Why it was cancelled' : 'Outcome'}>
                  <p className="rounded-xl border border-line px-4 py-3 text-[13px] whitespace-pre-wrap text-navy-800">{booking.outcome || booking.cancelReason}</p>
                </Section>
              )}

              <Section title="Internal notes">
                <NotesEditor booking={booking} canEdit={access.edit} />
              </Section>

              <Section title="History">
                <RecordTimeline items={activity} loading={loadings.getBookingActivity && !activity.length} />
              </Section>
            </div>

            <aside className="space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted">Owner</p>
                {access.assign ? (
                  <StaffSelect
                    permission="demos:read"
                    aria-label="Owner"
                    value={booking.ownerId}
                    onChange={(ownerId) => dispatch(assignBookingAsyncThunk({ id: booking.id, ownerId }))}
                  />
                ) : (
                  <p className="text-[13.5px] font-medium text-ink">{booking.owner ? `${booking.owner.firstName} ${booking.owner.lastName || ''}` : <span className="text-subtle italic">Unassigned</span>}</p>
                )}
              </div>
              <BookingMembers booking={booking} canEdit={access.edit} />
              {booking.completedAt && (
                <p className="flex items-center gap-1.5 text-xs text-muted">
                  <Clock className="size-3.5" /> Completed {formatDateTime(booking.completedAt)}
                </p>
              )}
            </aside>
          </div>
        </div>
      )}
      {ready && canCreateOrder && (
        <OrderFormDrawer
          open={ordering}
          onClose={() => setOrdering(false)}
          defaults={{ contact: booking.contact, booking: { id: booking.id, reference: booking.reference }, brand: booking.brand || '', productName: booking.productName || '' }}
          onSaved={(o) => navigate(`/orders/${o.id}`)}
        />
      )}
    </Drawer>
  );
}
