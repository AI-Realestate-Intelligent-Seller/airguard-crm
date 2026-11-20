import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CalendarPlus } from 'lucide-react';
import { Button, Checkbox, Drawer, Field, Input, Select, Switch, Textarea } from '@/components/ui';
import { MembersPicker, StaffSelect, brandDot, membersPayload, validateMembers } from '@/components/records';
import { createBookingAsyncThunk } from '@/redux/pagesSlices/bookingSlice';
import { useOptions } from '@/hooks/useOptions';
import { usePermission } from '@/hooks/usePermission';
import { DURATIONS } from './ScheduleDialog';

const initial = (me, canAssign, defaults = {}) => ({
  members: (defaults.contacts || (defaults.contact ? [defaults.contact] : [])).map((contact) => ({ kind: 'customer', contact })),
  brand: defaults.brand || 'airguard',
  productName: defaults.productName || '',
  type: 'virtual',
  source: 'phone',
  customerMessage: '',
  notes: '',
  preferredDate: '',
  preferredTime: '',
  scheduleNow: false,
  scheduledAt: '',
  durationMinutes: 30,
  location: '',
  ownerId: canAssign ? null : me?.id ?? null,
  notifyCustomer: true,
});

/**
 * Log a demo request (phone, email, walk-in) — optionally scheduling it straight away.
 * defaults: { contact | contacts, brand, productName } (e.g. booking from a deal: all its customers).
 */
export default function NewBookingDrawer({ open, onClose, onCreated, defaults }) {
  const dispatch = useDispatch();
  const me = useSelector((s) => s.auth.user);
  const loading = useSelector((s) => s.bookings.loadings.createBooking);
  const brands = useOptions('brands');
  const types = useOptions('bookingTypes');
  const sources = useOptions('bookingSources');
  const canAssign = usePermission('demos:assign');
  const [form, setForm] = useState(() => initial(me, canAssign, defaults));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      setForm(initial(me, canAssign, defaults));
      setErrors({});
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e) => {
    e?.preventDefault();
    const errs = validateMembers(form.members);
    if (form.scheduleNow) {
      if (!form.scheduledAt) errs.scheduledAt = 'Pick a date and time';
      else if (new Date(form.scheduledAt) < new Date()) errs.scheduledAt = 'Pick a time in the future';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const body = {
      members: membersPayload(form.members),
      brand: form.brand,
      productName: form.productName,
      type: form.type,
      source: form.source,
      customerMessage: form.customerMessage,
      notes: form.notes,
      preferredTime: form.preferredTime,
      ...(form.preferredDate && { preferredDate: form.preferredDate }),
      ownerId: form.ownerId,
      durationMinutes: form.durationMinutes,
      location: form.location,
      ...(form.scheduleNow && { scheduledAt: new Date(form.scheduledAt).toISOString(), notifyCustomer: form.notifyCustomer }),
    };
    const result = await dispatch(createBookingAsyncThunk(body));
    if (!result.error) {
      onCreated?.(result.payload);
      onClose();
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-xl"
      title="New demo booking"
      description="Log a demo from a call, email or visit and choose who joins: customers and AirGuard team members. Website requests arrive here automatically."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="accent" icon={CalendarPlus} loading={loading} onClick={submit}>
            {form.scheduleNow ? 'Create & schedule' : 'Create request'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-6">
        <MembersPicker value={form.members} onChange={(members) => set({ members })} errors={errors} />

        <section className="space-y-4">
          <h3 className="text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase">What they want to see</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Brand" required>
              <Select value={form.brand} onChange={(v) => set({ brand: v })} options={brands.map((b) => ({ ...b, dot: brandDot(b.value) }))} />
            </Field>
            <Field label="Product" optional>
              <Input value={form.productName} onChange={(e) => set({ productName: e.target.value })} placeholder="e.g. AirGuard XP" />
            </Field>
            <Field label="Demo type">
              <Select value={form.type} onChange={(v) => set({ type: v })} options={types} />
            </Field>
            <Field label="How did they reach us?">
              <Select value={form.source} onChange={(v) => set({ source: v })} options={sources.filter((s) => s.value !== 'website')} />
            </Field>
          </div>
          <Field label="What the customer said" optional>
            <Textarea rows={2} value={form.customerMessage} onChange={(e) => set({ customerMessage: e.target.value })} placeholder="Their questions, number of rooms, timing…" />
          </Field>
        </section>

        <section className="space-y-4 rounded-xl border border-line p-4">
          <Switch
            checked={form.scheduleNow}
            onChange={(v) => set({ scheduleNow: v })}
            label="Schedule it now"
            description="Turn off to save it as a request and schedule later."
          />
          {form.scheduleNow ? (
            <div className="grid animate-fade-in gap-4 sm:grid-cols-[1fr_150px]">
              <Field label="Date & time" required error={errors.scheduledAt}>
                <Input type="datetime-local" value={form.scheduledAt} onChange={(e) => set({ scheduledAt: e.target.value })} />
              </Field>
              <Field label="Duration">
                <Select value={form.durationMinutes} onChange={(v) => set({ durationMinutes: v })} options={DURATIONS} />
              </Field>
              <Field label={form.type === 'virtual' ? 'Meeting link' : form.type === 'phone' ? 'Number to call' : 'Address'} optional className="sm:col-span-2">
                <Input value={form.location} onChange={(e) => set({ location: e.target.value })} />
              </Field>
              <Checkbox className="sm:col-span-2" checked={form.notifyCustomer} onChange={(v) => set({ notifyCustomer: v })} label="Email all members a confirmation" description="Sent to every member with an email address, customers and team" />
            </div>
          ) : (
            <div className="grid animate-fade-in gap-4 sm:grid-cols-2">
              <Field label="Preferred date" optional>
                <Input type="date" value={form.preferredDate} onChange={(e) => set({ preferredDate: e.target.value })} />
              </Field>
              <Field label="Preferred time" optional>
                <Input value={form.preferredTime} onChange={(e) => set({ preferredTime: e.target.value })} placeholder="e.g. Mornings, after 4pm" />
              </Field>
            </div>
          )}
          <Field label="Owner" hint={canAssign ? 'Who runs the demo' : 'You can only assign demos to yourself'}>
            {canAssign ? (
              <StaffSelect permission="demos:read" value={form.ownerId} onChange={(v) => set({ ownerId: v })} />
            ) : (
              <Select
                value={form.ownerId || ''}
                onChange={(v) => set({ ownerId: v || null })}
                options={[
                  { value: me?.id, label: `${me?.firstName} ${me?.lastName || ''} (you)` },
                  { value: '', label: 'Unassigned' },
                ]}
              />
            )}
          </Field>
        </section>

        <Field label="Internal notes" optional hint="Only visible to the team">
          <Textarea rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
        </Field>
        <button type="submit" hidden />
      </form>
    </Drawer>
  );
}
