import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link2, TrendingUp } from 'lucide-react';
import { Button, Drawer, Field, Input, Select, Textarea } from '@/components/ui';
import { MembersPicker, StaffSelect, brandDot, membersPayload, validateMembers } from '@/components/records';
import { createDealAsyncThunk } from '@/redux/pagesSlices/dealSlice';
import { useOptions } from '@/hooks/useOptions';
import { usePermission } from '@/hooks/usePermission';
import { FOLLOW_UP_PRESETS } from '@/pages/inquiries/components/FollowUp';
import { num } from '@/pages/orders/orderUtils';
import { OPEN_STAGES, linesPayload, linesValue, money, validateLines } from '../salesUtils';
import DealProducts from './DealProducts';

const fresh = (me, defaults = {}) => ({
  customers: (defaults.contacts || (defaults.contact ? [defaults.contact] : [])).map((contact) => ({ kind: 'customer', contact })),
  title: defaults.title || '',
  brand: defaults.brand || '',
  stage: defaults.stage || (defaults.inquiry ? 'qualified' : 'new'),
  lines: [],
  value: '',
  expectedCloseDate: '',
  source: defaults.source || 'manual',
  ownerId: me?.id ?? null, // reps always own what they add; managers can change it
  nextStep: '',
  nextStepPreset: '1',
  notes: '',
});

/**
 * Add a deal by hand (phone call, trade show, referral) or from an inquiry / demo.
 * defaults: { contact | contacts, inquiry: { id, reference }, booking: { id, reference }, brand, title, source }.
 * Several customers can share one deal (e.g. partners at the same practice).
 * Reps always own what they add; people with sales:assign can pick the owner.
 */
export default function NewDealDrawer({ open, onClose, defaults, onCreated }) {
  const dispatch = useDispatch();
  const me = useSelector((s) => s.auth.user);
  const loading = useSelector((s) => s.deals.loadings.createDeal);
  const brands = useOptions('brands');
  const stages = useOptions('dealStages');
  const sources = useOptions('dealSources');
  const canAssign = usePermission('sales:assign');
  const [form, setForm] = useState(() => fresh(me, defaults));
  const [errors, setErrors] = useState({});
  const link = defaults?.inquiry || defaults?.booking;

  useEffect(() => {
    if (open) {
      setForm(fresh(me, defaults));
      setErrors({});
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const value = form.lines.length ? linesValue(form.lines) : num(form.value);

  const submit = async (e) => {
    e?.preventDefault();
    // from an inquiry / demo the customers come with it when none are listed
    const errs = { ...(link && !form.customers.length ? {} : validateMembers(form.customers)), ...validateLines(form.lines) };
    if (!form.brand) errs.brand = 'Choose the brand';
    if (form.nextStep.trim() && !form.nextStepPreset) errs.nextStep = 'Pick when';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const preset = FOLLOW_UP_PRESETS.find((p) => p.value === form.nextStepPreset);
    const body = {
      ...(form.customers.length && { customers: membersPayload(form.customers) }),
      title: form.title.trim() || undefined,
      brand: form.brand,
      stage: form.stage,
      ...(form.lines.length ? { items: linesPayload(form.lines) } : { value: num(form.value) }),
      ...(form.expectedCloseDate && { expectedCloseDate: form.expectedCloseDate }),
      source: form.source,
      ...(canAssign && { ownerId: form.ownerId }),
      ...(form.nextStep.trim() && { nextStep: form.nextStep.trim(), nextStepAt: preset.date().toISOString() }),
      notes: form.notes,
      inquiryId: defaults?.inquiry?.id,
      bookingId: defaults?.booking?.id,
    };
    const result = await dispatch(createDealAsyncThunk(body));
    if (!result.error) {
      onCreated?.(result.payload);
      onClose();
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-2xl"
      title="New deal"
      description="A sales opportunity you're working. Website inquiries, demo requests and purchases add themselves."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="accent" icon={TrendingUp} loading={loading} onClick={submit}>
            Add deal{value > 0 ? ` · ${money(value)}` : ''}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-6">
        {link && (
          <p className="flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-[13px] text-brand-800 ring-1 ring-brand-200">
            <Link2 className="size-4" /> From {defaults.inquiry ? 'inquiry' : 'demo'} <span className="font-semibold tabular">{link.reference}</span>
          </p>
        )}

        <MembersPicker customersOnly label="Customers" value={form.customers} onChange={(customers) => set({ customers })} errors={errors} hint="Add everyone asking together, e.g. the partners at one practice. The main contact is used for orders and emails." />

        <section className="grid gap-4 sm:grid-cols-2">
          <Field label="Brand" required error={errors.brand}>
            <Select value={form.brand} onChange={(v) => { set({ brand: v }); setErrors((x) => ({ ...x, brand: undefined })); }} options={brands.map((b) => ({ ...b, dot: brandDot(b.value) }))} placeholder="Choose a brand" error={errors.brand} aria-label="Brand" />
          </Field>
          <Field label="Stage">
            <Select value={form.stage} onChange={(v) => set({ stage: v })} options={stages.filter((s) => OPEN_STAGES.includes(s.value))} aria-label="Stage" />
          </Field>
          <Field label="Deal name" optional hint="Defaults to the practice and brand" className="sm:col-span-2">
            <Input value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={200} placeholder="e.g. Smile Dental · 3 operatories" />
          </Field>
        </section>

        <section className="space-y-3">
          <p className="text-[13px] font-medium text-navy-800">
            Products <span className="font-normal text-subtle">(optional; the value adds itself up)</span>
          </p>
          <DealProducts value={form.lines} onChange={(lines) => set({ lines })} brand={form.brand} errors={errors} />
          {!form.lines.length && (
            <Field label="Estimated value (USD)" optional className="max-w-xs">
              <Input type="number" min="0" step="any" inputMode="decimal" value={form.value} onChange={(e) => set({ value: e.target.value })} placeholder="0" className="tabular" />
            </Field>
          )}
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <Field label="Expected close" optional>
            <Input type="date" value={form.expectedCloseDate} onChange={(e) => set({ expectedCloseDate: e.target.value })} />
          </Field>
          <Field label="Came in via">
            <Select value={form.source} onChange={(v) => set({ source: v })} options={sources} aria-label="Source" />
          </Field>
          {canAssign && (
            <Field label="Owner" hint="Gets an email when it isn't you" className="sm:col-span-2">
              <StaffSelect permission="sales:update" value={form.ownerId} onChange={(v) => set({ ownerId: v })} aria-label="Owner" />
            </Field>
          )}
        </section>

        <section className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
          <Field label="Next step" optional error={errors.nextStep}>
            <Input value={form.nextStep} onChange={(e) => set({ nextStep: e.target.value })} maxLength={200} placeholder="e.g. Call to book a demo" />
          </Field>
          <Field label="When">
            <Select value={form.nextStepPreset} onChange={(v) => set({ nextStepPreset: v })} options={FOLLOW_UP_PRESETS.map(({ value: v, label }) => ({ value: v, label }))} aria-label="Next step due" />
          </Field>
        </section>

        <Field label="Notes" optional>
          <Textarea rows={3} value={form.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={10000} placeholder="Anything the team should know" />
        </Field>
        <button type="submit" hidden />
      </form>
    </Drawer>
  );
}
