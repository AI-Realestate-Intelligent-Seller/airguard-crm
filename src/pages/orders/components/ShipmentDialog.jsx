import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Truck } from 'lucide-react';
import { Button, Checkbox, Field, Input, Modal, ModalBody, ModalFooter, Select, Textarea } from '@/components/ui';
import { addShipmentAsyncThunk, updateShipmentAsyncThunk } from '@/redux/pagesSlices/orderSlice';
import { useOptions } from '@/hooks/useOptions';
import { cn } from '@/utils/cn';
import { num } from '../orderUtils';

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Add a shipment (choose items + quantities, default = everything not shipped yet) or edit one
 * (tracking, status, dates). The order's status follows its shipments on the server.
 */
export default function ShipmentDialog({ order, shipment, open, onClose }) {
  const dispatch = useDispatch();
  const carriers = useOptions('shipmentCarriers');
  const statuses = useOptions('shipmentStatuses');
  const saving = useSelector((s) => (shipment ? s.orders.loadings.updateShipment : s.orders.loadings.addShipment));
  const editing = !!shipment;
  const canEmail = !!order.contact?.email;
  const [form, setForm] = useState({});
  const [qty, setQty] = useState({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(
      editing
        ? {
            carrier: shipment.carrier,
            carrierName: shipment.carrierName || '',
            trackingNumber: shipment.trackingNumber || '',
            trackingUrl: shipment.trackingUrl || '',
            status: shipment.status,
            estimatedDelivery: shipment.estimatedDelivery || '',
            notes: shipment.notes || '',
            notifyCustomer: canEmail,
          }
        : { carrier: 'ups', carrierName: '', trackingNumber: '', trackingUrl: '', status: 'in_transit', estimatedDelivery: '', notes: '', notifyCustomer: canEmail }
    );
    setQty(Object.fromEntries(order.items.map((i) => [i.id, i.unshipped ?? i.quantity])));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const carrier = carriers.find((c) => c.value === form.carrier);
  const shippable = order.items.filter((i) => (i.unshipped ?? i.quantity) > 0);
  const units = Object.values(qty).reduce((n, v) => n + num(v), 0);
  // same rule as the API: one tracking email per shipment, once there's something to track
  const alreadyEmailed = !!shipment?.customerNotifiedAt;
  const trackable = !!form.status && !['delivered', 'failed', 'returned'].includes(form.status) && (!!form.trackingNumber?.trim() || ['in_transit', 'out_for_delivery'].includes(form.status));

  const save = async (e) => {
    e?.preventDefault();
    if (!editing && !units) return setError('Choose at least one item to ship');
    if (form.carrier === 'other' && !form.carrierName.trim()) return setError('Name the courier');
    setError('');
    const body = {
      carrier: form.carrier,
      carrierName: form.carrier === 'other' ? form.carrierName : null,
      trackingNumber: form.trackingNumber,
      trackingUrl: form.trackingUrl,
      status: form.status,
      estimatedDelivery: form.estimatedDelivery || null,
      notes: form.notes,
      notifyCustomer: !!form.notifyCustomer,
    };
    const result = editing
      ? await dispatch(updateShipmentAsyncThunk({ id: order.id, shipmentId: shipment.id, ...body }))
      : await dispatch(addShipmentAsyncThunk({ id: order.id, ...body, items: shippable.map((i) => ({ orderItemId: i.id, quantity: Math.round(num(qty[i.id])) })).filter((i) => i.quantity > 0) }));
    if (!result.error) onClose();
    return undefined;
  };

  return (
    <Modal open={open} onClose={onClose} size="lg" icon={Truck} title={editing ? 'Update shipment' : 'Add shipment'} description={editing ? 'Tracking details and where the parcel is now.' : `What's going out for ${order.reference}, and how to track it.`}>
      <form onSubmit={save}>
        <ModalBody className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Courier" required>
              <Select value={form.carrier} onChange={(v) => set({ carrier: v })} options={carriers.map((c) => ({ value: c.value, label: c.label, description: c.group }))} searchable />
            </Field>
            {form.carrier === 'other' ? (
              <Field label="Courier name" required>
                <Input value={form.carrierName} onChange={(e) => set({ carrierName: e.target.value })} placeholder="e.g. a local courier" />
              </Field>
            ) : (
              <Field label="Status">
                <Select value={form.status} onChange={(v) => set({ status: v })} options={editing ? statuses : statuses.filter((s) => !['failed', 'returned'].includes(s.value))} />
              </Field>
            )}
            {form.carrier === 'other' && (
              <Field label="Status">
                <Select value={form.status} onChange={(v) => set({ status: v })} options={editing ? statuses : statuses.filter((s) => !['failed', 'returned'].includes(s.value))} />
              </Field>
            )}
            <Field label="Tracking number" optional>
              <Input value={form.trackingNumber} onChange={(e) => set({ trackingNumber: e.target.value })} className="font-mono text-[13px]" placeholder="e.g. 7730 1234 5678" />
            </Field>
            <Field label="Expected delivery" optional>
              <Input type="date" min={today()} value={form.estimatedDelivery} onChange={(e) => set({ estimatedDelivery: e.target.value })} />
            </Field>
            <Field
              label="Tracking link"
              optional
              className="sm:col-span-2"
              hint={carrier?.trackingUrl ? `Filled in automatically for ${carrier.label} from the tracking number` : "Paste the courier's tracking page so the customer can follow the parcel"}
            >
              <Input type="url" value={form.trackingUrl} onChange={(e) => set({ trackingUrl: e.target.value })} placeholder="https://" />
            </Field>
          </div>

          {!editing && (
            <section className="space-y-2" aria-label="Items in this shipment">
              <div className="flex items-end justify-between">
                <p className="text-[13px] font-medium text-navy-800">In this shipment</p>
                <p className="text-xs text-muted">{units} {units === 1 ? 'unit' : 'units'}</p>
              </div>
              <ul className="divide-y divide-line rounded-xl ring-1 ring-line">
                {shippable.map((i) => {
                  const left = i.unshipped ?? i.quantity;
                  return (
                    <li key={i.id} className="flex items-center gap-3 px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium text-ink">{i.name}</p>
                        <p className="text-xs text-muted">
                          {left} of {i.quantity} left to ship
                        </p>
                      </div>
                      <Input
                        type="number"
                        min="0"
                        max={left}
                        step="1"
                        size="sm"
                        value={qty[i.id] ?? ''}
                        onChange={(e) => setQty((q) => ({ ...q, [i.id]: e.target.value === '' ? '' : Math.min(left, Math.max(0, Number(e.target.value))) }))}
                        aria-label={`Units of ${i.name}`}
                        className={cn('w-20 text-right tabular')}
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <Field label="Notes" optional>
            <Textarea rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. 2 boxes, fragile" />
          </Field>

          {alreadyEmailed ? (
            <p className="text-[12.5px] text-muted">Tracking was emailed to the customer on {new Date(shipment.customerNotifiedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.</p>
          ) : trackable ? (
            <Checkbox
              checked={!!form.notifyCustomer}
              onChange={(v) => set({ notifyCustomer: v })}
              disabled={!canEmail}
              label="Email the customer their tracking details"
              description={canEmail ? `Sends the courier, tracking number and tracking link to ${order.contact.email}` : 'The customer has no email address'}
            />
          ) : (
            canEmail && <p className="text-[12.5px] text-muted">The customer is emailed their tracking as soon as this shipment has a tracking number or is on its way.</p>
          )}
          {error && <p className="text-[13px] font-medium text-danger-700">{error}</p>}
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="accent" icon={Truck} loading={saving}>
            {editing ? 'Save shipment' : 'Add shipment'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
