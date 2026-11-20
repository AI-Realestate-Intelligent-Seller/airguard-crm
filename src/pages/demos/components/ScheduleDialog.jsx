import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CalendarClock } from 'lucide-react';
import { Button, Checkbox, Field, Input, Modal, ModalBody, ModalFooter, Select } from '@/components/ui';
import { StaffSelect, memberEmails } from '@/components/records';
import { scheduleBookingAsyncThunk } from '@/redux/pagesSlices/bookingSlice';
import { useOptions } from '@/hooks/useOptions';
import { usePermission } from '@/hooks/usePermission';
import { formatSlot, toLocalInput } from '@/utils/format';

export const DURATIONS = [15, 30, 45, 60, 90, 120].map((m) => ({ value: m, label: m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? 's' : ''}` }));

/** Next round half hour, tomorrow if it's late. */
const suggestedSlot = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0);
  if (d.getHours() >= 17) {
    d.setDate(d.getDate() + 1);
    d.setHours(10, 0, 0, 0);
  }
  return d;
};

const locationHint = { virtual: 'Meeting link', in_person: 'Address', phone: 'Phone number to call' };

/** Schedule or reschedule a demo. */
export default function ScheduleDialog({ booking, open, onClose, onSaved }) {
  const dispatch = useDispatch();
  const me = useSelector((s) => s.auth.user);
  const loading = useSelector((s) => s.bookings.loadings.scheduleBooking);
  const types = useOptions('bookingTypes');
  const canAssign = usePermission('demos:assign');
  const [form, setForm] = useState({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !booking) return;
    setError('');
    setForm({
      scheduledAt: toLocalInput(booking.scheduledAt || suggestedSlot()),
      durationMinutes: booking.durationMinutes || 30,
      type: booking.type,
      location: booking.location || '',
      ownerId: booking.ownerId || (canAssign ? null : me?.id),
      notifyCustomer: memberEmails(booking).length > 0,
    });
  }, [open, booking]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!booking) return null;
  const rescheduling = booking.status === 'scheduled';
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e) => {
    e?.preventDefault();
    if (!form.scheduledAt) return setError('Pick a date and time');
    const when = new Date(form.scheduledAt);
    if (when < new Date(Date.now() - 5 * 60 * 1000)) return setError('Pick a time in the future');
    const result = await dispatch(
      scheduleBookingAsyncThunk({
        id: booking.id,
        scheduledAt: when.toISOString(),
        durationMinutes: form.durationMinutes,
        type: form.type,
        location: form.location,
        notifyCustomer: !!form.notifyCustomer,
        ...(form.ownerId !== booking.ownerId && { ownerId: form.ownerId }),
      })
    );
    if (!result.error) {
      onSaved?.(result.payload);
      onClose();
    }
    return undefined;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={CalendarClock}
      title={rescheduling ? `Reschedule ${booking.reference}` : `Schedule ${booking.reference}`}
      description={rescheduling ? `Currently ${formatSlot(booking.scheduledAt)}` : booking.preferredDate || booking.preferredTime ? `Customer prefers ${[booking.preferredDate, booking.preferredTime].filter(Boolean).join(', ')}` : 'Pick a time that works for the customer'}
    >
      <form onSubmit={submit}>
        <ModalBody className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
            <Field label="Date & time" required error={error}>
              <Input type="datetime-local" value={form.scheduledAt || ''} onChange={(e) => set({ scheduledAt: e.target.value })} data-autofocus />
            </Field>
            <Field label="Duration">
              <Select value={form.durationMinutes} onChange={(v) => set({ durationMinutes: v })} options={DURATIONS} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Demo type">
              <Select value={form.type} onChange={(v) => set({ type: v })} options={types} />
            </Field>
            <Field label="Owner" hint={!canAssign ? 'You can take unowned demos yourself' : undefined}>
              <StaffSelect permission="demos:read" value={form.ownerId} onChange={(v) => set({ ownerId: v })} disabled={!canAssign && booking.ownerId && booking.ownerId !== me?.id} />
            </Field>
          </div>
          <Field label={locationHint[form.type] || 'Location'} optional>
            <Input value={form.location || ''} onChange={(e) => set({ location: e.target.value })} placeholder={form.type === 'virtual' ? 'https://…' : ''} />
          </Field>
          <Checkbox
            checked={!!form.notifyCustomer}
            disabled={!memberEmails(booking).length}
            onChange={(v) => set({ notifyCustomer: v })}
            label={rescheduling ? 'Email all members the new time' : 'Email all members a confirmation'}
            description={memberEmails(booking).length ? `Sent to ${memberEmails(booking).join(', ')}` : 'No member has an email address'}
          />
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="accent" loading={loading} icon={CalendarClock}>
            {rescheduling ? 'Reschedule' : 'Schedule demo'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
