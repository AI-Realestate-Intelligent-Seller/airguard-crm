import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link2, PackagePlus, Save } from 'lucide-react';
import { Button, Checkbox, Drawer, Field, Input, Select, Switch, Textarea } from '@/components/ui';
import { ContactPicker, StaffSelect, contactPayload, emptyContactValue, validateContactValue } from '@/components/records';
import { createOrderAsyncThunk, updateOrderAsyncThunk } from '@/redux/pagesSlices/orderSlice';
import { useOptions } from '@/hooks/useOptions';
import { DEFAULT_COUNTRY, countryOptions } from '@/utils/countries';
import { EMPTY_ADDRESS, addressPayload, emptyItem, itemsFromOrder, itemsPayload, money, num, totalsOf, validateItems } from '../orderUtils';
import ItemsEditor from './ItemsEditor';

const fromOrder = (order) => ({
  contact: emptyContactValue,
  lines: { items: itemsFromOrder(order), discountTotal: order.discountTotal || '', shippingFee: order.shippingFee || '', taxTotal: order.taxTotal || '' },
  currency: order.currency,
  source: order.source,
  confirmed: order.status !== 'pending',
  paymentMethod: order.paymentMethod || '',
  amountPaid: '',
  address: { ...EMPTY_ADDRESS, ...(order.shippingAddress || {}), country: order.shippingAddress?.country || DEFAULT_COUNTRY },
  ownerId: order.ownerId,
  notes: order.notes || '',
  notifyCustomer: false,
});

const fresh = ({ currency, me, defaults = {} }) => ({
  contact: defaults.contact ? { ...emptyContactValue, contact: defaults.contact } : emptyContactValue,
  lines: { items: defaults.items?.length ? defaults.items : [{ ...emptyItem(defaults.brand || ''), name: defaults.productName || '' }], discountTotal: '', shippingFee: '', taxTotal: '' },
  currency,
  source: defaults.source || 'manual',
  confirmed: true,
  paymentMethod: '',
  amountPaid: '',
  address: { ...EMPTY_ADDRESS, country: DEFAULT_COUNTRY },
  ownerId: me?.id ?? null,
  notes: '',
  notifyCustomer: true,
});

/**
 * Record a sale, or edit an existing order (items, money, address, owner, notes).
 * defaults (new orders): { contact, inquiry | booking | deal: { id, reference }, brand, productName, items (editor rows) }.
 * From a deal, saving links the order to it and marks the deal won.
 */
export default function OrderFormDrawer({ open, onClose, order, defaults, onSaved }) {
  const dispatch = useDispatch();
  const me = useSelector((s) => s.auth.user);
  const defaultCurrency = useSelector((s) => s.meta.options?.defaultOrderCurrency) || 'USD';
  const currencies = useOptions('currencies');
  const sources = useOptions('orderSources');
  const methods = useOptions('paymentMethods');
  const saving = useSelector((s) => (order ? s.orders.loadings.updateOrder : s.orders.loadings.createOrder));
  const editing = !!order;
  const [form, setForm] = useState(() => fresh({ currency: defaultCurrency, me, defaults }));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setForm(editing ? fromOrder(order) : fresh({ currency: defaultCurrency, me, defaults }));
    setErrors({});
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setAddress = (patch) => setForm((f) => ({ ...f, address: { ...f.address, ...patch } }));
  const { total } = totalsOf(form.lines.items, form.lines);
  const link = defaults?.deal || defaults?.inquiry || defaults?.booking;

  // a picked customer fills the delivery name / phone when they're still empty
  useEffect(() => {
    const c = form.contact.mode === 'new' ? form.contact.fields : form.contact.contact;
    if (!c || editing) return;
    setForm((f) => ({
      ...f,
      address: {
        ...f.address,
        name: f.address.name || [c.firstName, c.lastName].filter(Boolean).join(' '),
        phone: f.address.phone || c.phone || '',
      },
    }));
  }, [form.contact.contact?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e?.preventDefault();
    const errs = { ...(editing ? {} : validateContactValue(form.contact)), ...validateItems(form.lines.items) };
    if (num(form.amountPaid) > total) errs.amountPaid = `More than the order total (${money(total, form.currency)})`;
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const shared = {
      items: itemsPayload(form.lines.items),
      discountTotal: num(form.lines.discountTotal),
      shippingFee: num(form.lines.shippingFee),
      taxTotal: num(form.lines.taxTotal),
      currency: form.currency,
      source: form.source,
      shippingAddress: addressPayload(form.address),
      ownerId: form.ownerId,
      notes: form.notes,
    };
    const result = editing
      ? await dispatch(updateOrderAsyncThunk({ id: order.id, ...shared }))
      : await dispatch(
          createOrderAsyncThunk({
            ...contactPayload(form.contact),
            ...shared,
            status: form.confirmed ? 'confirmed' : 'pending',
            paymentMethod: form.paymentMethod || null,
            amountPaid: num(form.amountPaid),
            inquiryId: defaults?.inquiry?.id ?? null,
            bookingId: defaults?.booking?.id ?? null,
            ...(defaults?.deal && { dealId: defaults.deal.id }),
            notifyCustomer: form.confirmed && form.notifyCustomer,
          })
        );
    if (!result.error) {
      onSaved?.(result.payload);
      onClose();
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-2xl"
      title={editing ? `Edit ${order.reference}` : 'New order'}
      description={editing ? 'Change items, prices, delivery details or the owner. Payment and status have their own actions.' : 'Record a sale. Website store purchases arrive here automatically.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="accent" icon={editing ? Save : PackagePlus} loading={saving} onClick={submit}>
            {editing ? 'Save changes' : `Record order · ${money(total, form.currency)}`}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-7">
        {link && !editing && (
          <p className="flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-[13px] text-brand-800 ring-1 ring-brand-200">
            <Link2 className="size-4" /> Linked to {defaults.deal ? 'deal' : defaults.inquiry ? 'inquiry' : 'demo'} <span className="font-semibold tabular">{link.reference}</span>
            {defaults.deal && <span className="text-brand-700">· saving marks it won</span>}
          </p>
        )}

        {!editing && <ContactPicker value={form.contact} onChange={(contact) => set({ contact })} errors={errors} />}

        <ItemsEditor value={form.lines} onChange={(lines) => set({ lines })} currency={form.currency} errors={errors} />

        <section className="grid gap-4 sm:grid-cols-3">
          <Field label="Currency">
            <Select value={form.currency} onChange={(v) => set({ currency: v })} options={(currencies.length ? currencies : [form.currency]).map((c) => ({ value: c, label: c }))} />
          </Field>
          <Field label="Order came in via">
            <Select value={form.source} onChange={(v) => set({ source: v })} options={sources.length ? sources : [{ value: form.source, label: form.source }]} />
          </Field>
          <Field label="Owner" hint="Follows the order through delivery">
            <StaffSelect permission="orders:read" value={form.ownerId} onChange={(v) => set({ ownerId: v })} />
          </Field>
        </section>

        {!editing && (
          <section className="space-y-4 rounded-xl p-4 ring-1 ring-line">
            <Switch checked={form.confirmed} onChange={(v) => set({ confirmed: v })} label="The customer has confirmed this order" description="Off = pending: a quote or an order you still need to confirm" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Payment method" optional>
                <Select value={form.paymentMethod} onChange={(v) => set({ paymentMethod: v })} options={[{ value: '', label: 'Not decided yet' }, ...methods]} />
              </Field>
              <Field label="Amount paid so far" optional error={errors.amountPaid}>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={form.amountPaid}
                  onChange={(e) => set({ amountPaid: e.target.value })}
                  placeholder="0"
                  className="tabular"
                  trailing={
                    total > 0 && (
                      <button type="button" className="cursor-pointer text-xs font-medium text-brand-600 hover:underline" onClick={() => set({ amountPaid: String(total) })}>
                        Full
                      </button>
                    )
                  }
                />
              </Field>
            </div>
          </section>
        )}

        <section className="space-y-3" aria-label="Delivery address">
          <p className="text-[13px] font-medium text-navy-800">
            Delivery address <span className="font-normal text-subtle">(optional)</span>
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input value={form.address.name} onChange={(e) => setAddress({ name: e.target.value })} placeholder="Recipient name" aria-label="Recipient name" />
            <Input value={form.address.phone} onChange={(e) => setAddress({ phone: e.target.value })} placeholder="Phone for the courier" aria-label="Recipient phone" />
            <Input value={form.address.line1} onChange={(e) => setAddress({ line1: e.target.value })} placeholder="Street address" aria-label="Address line 1" className="sm:col-span-2" />
            <Input value={form.address.line2} onChange={(e) => setAddress({ line2: e.target.value })} placeholder="Area, building, floor (optional)" aria-label="Address line 2" className="sm:col-span-2" />
            <Input value={form.address.city} onChange={(e) => setAddress({ city: e.target.value })} placeholder="City" aria-label="City" />
            <Input value={form.address.region} onChange={(e) => setAddress({ region: e.target.value })} placeholder="State" aria-label="State" />
            <Input value={form.address.postalCode} onChange={(e) => setAddress({ postalCode: e.target.value })} placeholder="ZIP code" aria-label="ZIP code" />
            <Select value={form.address.country} onChange={(v) => setAddress({ country: v })} options={countryOptions(form.address.country)} searchable placeholder="Country" aria-label="Country" />
          </div>
        </section>

        <Field label="Internal notes" optional hint="Only your team sees these">
          <Textarea rows={3} value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. Deliver after 2 pm, call before arriving" />
        </Field>

        {!editing && form.confirmed && (
          <Checkbox
            checked={form.notifyCustomer}
            onChange={(v) => set({ notifyCustomer: v })}
            label="Email the customer an order confirmation"
            description="Lists the items, total and delivery address. Only sent when the customer has an email address"
          />
        )}
        <button type="submit" hidden />
      </form>
    </Drawer>
  );
}
