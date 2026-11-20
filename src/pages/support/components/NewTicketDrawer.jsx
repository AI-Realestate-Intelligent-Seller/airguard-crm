import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { LifeBuoy } from 'lucide-react';
import { Button, Checkbox, Drawer, Field, Input, Select, Textarea } from '@/components/ui';
import { ContactPicker, StaffSelect, brandDot, contactPayload, emptyContactValue, validateContactValue } from '@/components/records';
import { createTicketAsyncThunk } from '@/redux/pagesSlices/supportSlice';
import { useOptions } from '@/hooks/useOptions';
import { usePermission } from '@/hooks/usePermission';

const initial = () => ({
  contact: emptyContactValue,
  subject: '',
  message: '',
  brand: '',
  productName: '',
  category: 'question',
  priority: 'normal',
  channel: 'phone',
  assigneeId: null,
  notifyCustomer: true,
});

/** Open a ticket on a customer's behalf (call, email, walk-in). */
export default function NewTicketDrawer({ open, onClose, onCreated }) {
  const dispatch = useDispatch();
  const me = useSelector((s) => s.auth.user);
  const loading = useSelector((s) => s.support.loadings.createTicket);
  const brands = useOptions('brands');
  const categories = useOptions('ticketCategories');
  const priorities = useOptions('ticketPriorities');
  const channels = useOptions('ticketChannels');
  const canAssign = usePermission('support:assign');
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      setForm(initial());
      setErrors({});
    }
  }, [open]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e) => {
    e?.preventDefault();
    const errs = validateContactValue(form.contact);
    if (form.subject.trim().length < 3) errs.subject = 'Add a short subject';
    if (!form.message.trim()) errs.message = 'Describe the issue';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const result = await dispatch(
      createTicketAsyncThunk({
        ...contactPayload(form.contact),
        subject: form.subject,
        message: form.message,
        brand: form.brand || null,
        productName: form.productName,
        category: form.category,
        priority: form.priority,
        channel: form.channel,
        assigneeId: form.assigneeId,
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
      title="New support ticket"
      description="Log a request that came in by phone or email. Website submissions create tickets automatically."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="accent" icon={LifeBuoy} loading={loading} onClick={submit}>
            Create ticket
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-6">
        <ContactPicker value={form.contact} onChange={(contact) => set({ contact })} errors={errors} />

        <section className="space-y-4">
          <Field label="Subject" required error={errors.subject}>
            <Input value={form.subject} onChange={(e) => set({ subject: e.target.value })} placeholder="e.g. Filter light stays red after replacement" />
          </Field>
          <Field label="What the customer reported" required error={errors.message} hint="Saved as the customer's first message in the conversation">
            <Textarea rows={5} value={form.message} onChange={(e) => set({ message: e.target.value })} />
          </Field>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <Field label="Category">
            <Select value={form.category} onChange={(v) => set({ category: v })} options={categories} />
          </Field>
          <Field label="Priority">
            <Select value={form.priority} onChange={(v) => set({ priority: v })} options={priorities} />
          </Field>
          <Field label="Brand" optional>
            <Select value={form.brand} onChange={(v) => set({ brand: v })} options={[{ value: '', label: 'Not product-specific' }, ...brands.map((b) => ({ ...b, dot: brandDot(b.value) }))]} />
          </Field>
          <Field label="Product" optional>
            <Input value={form.productName} onChange={(e) => set({ productName: e.target.value })} placeholder="e.g. Monarch" />
          </Field>
          <Field label="Received via">
            <Select value={form.channel} onChange={(v) => set({ channel: v })} options={channels.filter((c) => c.value !== 'web')} />
          </Field>
          <Field label="Assignee">
            {canAssign ? (
              <StaffSelect permission="support:read" value={form.assigneeId} onChange={(v) => set({ assigneeId: v })} />
            ) : (
              <Select
                value={form.assigneeId || ''}
                onChange={(v) => set({ assigneeId: v || null })}
                options={[
                  { value: '', label: 'Unassigned' },
                  { value: me?.id, label: `${me?.firstName} (you)` },
                ]}
              />
            )}
          </Field>
        </section>
        <Checkbox
          checked={form.notifyCustomer}
          onChange={(v) => set({ notifyCustomer: v })}
          label="Email the customer a confirmation with the ticket reference"
          description="Only sent when the customer has an email address"
        />
        <button type="submit" hidden />
      </form>
    </Drawer>
  );
}
