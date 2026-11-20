import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Inbox } from 'lucide-react';
import { Button, Checkbox, Drawer, Field, Input, Select, Textarea } from '@/components/ui';
import { ContactPicker, brandDot, contactPayload, emptyContactValue, validateContactValue } from '@/components/records';
import { createInquiryAsyncThunk } from '@/redux/pagesSlices/inquirySlice';
import { useOptions } from '@/hooks/useOptions';
import { usePermission } from '@/hooks/usePermission';
import { useStaff } from '@/hooks/useStaff';
import { FOLLOW_UP_PRESETS } from './FollowUp';

const initial = (inbox) => ({
  inbox: inbox || '',
  contact: emptyContactValue,
  subject: '',
  message: '',
  channel: 'phone',
  priority: 'normal',
  brand: '',
  productName: '',
  orderNumber: '',
  assigneeId: 'auto',
  followUp: '',
  notifyCustomer: false,
});

/** Log an inquiry that came in by phone, WhatsApp, social media or in person. */
export default function NewInquiryDrawer({ open, onClose, onCreated, defaultInbox }) {
  const dispatch = useDispatch();
  const me = useSelector((s) => s.auth.user);
  const inboxes = useSelector((s) => s.inquiries.inboxes);
  const loading = useSelector((s) => s.inquiries.loadings.createInquiry);
  const brands = useOptions('brands');
  const priorities = useOptions('ticketPriorities');
  const channels = useOptions('inquiryChannels');
  const canAssign = usePermission('inquiries:assign');
  const { staff } = useStaff(canAssign ? 'inquiries:update' : null);
  const [form, setForm] = useState(() => initial(defaultInbox));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      setForm(initial(defaultInbox || inboxes[0]?.key));
      setErrors({});
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const inbox = inboxes.find((b) => b.key === form.inbox);
  const teamSize = inbox?.members?.length || 0;

  const assigneeOptions = useMemo(
    () => [
      {
        value: 'auto',
        label: 'Next in the team rotation',
        description: inbox ? (inbox.autoAssign && teamSize ? `Round-robin across ${teamSize} ${teamSize === 1 ? 'person' : 'people'}` : 'Auto-assign is off or the team is empty, so it stays unassigned') : undefined,
      },
      { value: '', label: 'Leave unassigned' },
      ...(canAssign
        ? staff.map((u) => ({ value: u.id, label: u.id === me?.id ? `${u.fullName} (you)` : u.fullName, description: u.jobTitle || u.role?.name }))
        : [{ value: me?.id, label: `${me?.firstName} (you)` }]),
    ],
    [inbox, teamSize, canAssign, staff, me]
  );

  const submit = async (e) => {
    e?.preventDefault();
    const errs = validateContactValue(form.contact);
    if (!form.inbox) errs.inbox = 'Choose an inbox';
    if (form.subject.trim().length < 3) errs.subject = 'Add a short subject';
    if (!form.message.trim()) errs.message = 'Write down what the customer asked';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const followUp = FOLLOW_UP_PRESETS.find((p) => p.value === form.followUp);
    const result = await dispatch(
      createInquiryAsyncThunk({
        inbox: form.inbox,
        ...contactPayload(form.contact),
        subject: form.subject,
        message: form.message,
        channel: form.channel,
        priority: form.priority,
        brand: form.brand || null,
        productName: form.productName,
        orderNumber: form.orderNumber,
        assigneeId: form.assigneeId === '' ? null : form.assigneeId,
        ...(followUp && { followUpAt: followUp.date().toISOString() }),
        notifyCustomer: form.notifyCustomer,
      })
    );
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
      title="New inquiry"
      description="Log an inquiry from a call, WhatsApp, social media or a visit. Website forms and emails arrive by themselves."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="accent" icon={Inbox} loading={loading} onClick={submit}>
            Create inquiry
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-6">
        <Field label="Inbox" required error={errors.inbox} hint={inbox?.description}>
          <Select value={form.inbox} onChange={(v) => set({ inbox: v })} options={inboxes.map((b) => ({ value: b.key, label: b.name }))} placeholder="Choose an inbox" />
        </Field>

        <ContactPicker value={form.contact} onChange={(contact) => set({ contact })} errors={errors} />

        <section className="space-y-4">
          <Field label="Subject" required error={errors.subject}>
            <Input value={form.subject} onChange={(e) => set({ subject: e.target.value })} placeholder="e.g. Quote for 3 XP units for a dental chain" />
          </Field>
          <Field label="What the customer asked" required error={errors.message} hint="Saved as the customer's first message in the conversation">
            <Textarea rows={5} value={form.message} onChange={(e) => set({ message: e.target.value })} />
          </Field>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <Field label="Received via">
            <Select value={form.channel} onChange={(v) => set({ channel: v })} options={channels.filter((c) => c.value !== 'web')} />
          </Field>
          <Field label="Priority">
            <Select value={form.priority} onChange={(v) => set({ priority: v })} options={priorities} />
          </Field>
          <Field label="Brand" optional>
            <Select value={form.brand} onChange={(v) => set({ brand: v })} options={[{ value: '', label: 'Not product-specific' }, ...brands.map((b) => ({ ...b, dot: brandDot(b.value) }))]} />
          </Field>
          <Field label="Product" optional>
            <Input value={form.productName} onChange={(e) => set({ productName: e.target.value })} placeholder="e.g. AirGuard XP" />
          </Field>
          <Field label="Order number" optional>
            <Input value={form.orderNumber} onChange={(e) => set({ orderNumber: e.target.value })} placeholder="e.g. KH-10042" />
          </Field>
          <Field label="Follow up" optional>
            <Select value={form.followUp} onChange={(v) => set({ followUp: v })} options={[{ value: '', label: 'No follow-up yet' }, ...FOLLOW_UP_PRESETS.map(({ value, label }) => ({ value, label }))]} />
          </Field>
          <Field label="Assign to" className="sm:col-span-2">
            <Select value={form.assigneeId ?? ''} onChange={(v) => set({ assigneeId: v })} options={assigneeOptions} searchable={assigneeOptions.length > 8} />
          </Field>
        </section>
        <Checkbox
          checked={form.notifyCustomer}
          onChange={(v) => set({ notifyCustomer: v })}
          label="Email the customer a confirmation with the inquiry reference"
          description="Only sent when the customer has an email address"
        />
        <button type="submit" hidden />
      </form>
    </Drawer>
  );
}
