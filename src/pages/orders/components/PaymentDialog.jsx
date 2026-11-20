import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Wallet } from 'lucide-react';
import { Button, Checkbox, Field, Input, Modal, ModalBody, ModalFooter, Select } from '@/components/ui';
import { updateOrderPaymentAsyncThunk } from '@/redux/pagesSlices/orderSlice';
import { useOptions } from '@/hooks/useOptions';
import { money, num } from '../orderUtils';

/** Record how much the customer has paid (the payment status follows), the method, or a refund. */
export default function PaymentDialog({ order, open, onClose }) {
  const dispatch = useDispatch();
  const methods = useOptions('paymentMethods');
  const saving = useSelector((s) => s.orders.loadings.updateOrderPayment);
  const [form, setForm] = useState({ amountPaid: '', paymentMethod: '', refunded: false });
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm({ amountPaid: String(order.amountPaid || ''), paymentMethod: order.paymentMethod || '', refunded: order.paymentStatus === 'refunded' });
      setError('');
    }
  }, [open, order]);

  const balance = Math.max(0, order.total - num(form.amountPaid));
  const save = async (e) => {
    e.preventDefault();
    if (num(form.amountPaid) > order.total) return setError(`More than the order total (${money(order.total, order.currency)})`);
    const r = await dispatch(updateOrderPaymentAsyncThunk({ id: order.id, amountPaid: num(form.amountPaid), paymentMethod: form.paymentMethod || null, refunded: form.refunded }));
    if (!r.error) onClose();
    return undefined;
  };

  return (
    <Modal open={open} onClose={onClose} icon={Wallet} title="Payment" description={`${order.reference} · total ${money(order.total, order.currency)}`}>
      <form onSubmit={save}>
        <ModalBody className="space-y-4">
          <Field label="Amount paid" error={error} hint={form.refunded ? 'Marked as refunded' : balance > 0 ? `${money(balance, order.currency)} still due` : 'Paid in full'}>
            <Input
              type="number"
              min="0"
              step="any"
              value={form.amountPaid}
              onChange={(e) => setForm((f) => ({ ...f, amountPaid: e.target.value }))}
              className="tabular"
              data-autofocus
              trailing={
                <button type="button" className="cursor-pointer text-xs font-medium text-brand-600 hover:underline" onClick={() => setForm((f) => ({ ...f, amountPaid: String(order.total) }))}>
                  Full
                </button>
              }
            />
          </Field>
          <Field label="Method">
            <Select value={form.paymentMethod} onChange={(v) => setForm((f) => ({ ...f, paymentMethod: v }))} options={[{ value: '', label: 'Not set' }, ...methods]} />
          </Field>
          <Checkbox checked={form.refunded} onChange={(v) => setForm((f) => ({ ...f, refunded: v }))} label="The payment was refunded" description="Keeps the order marked Refunded whatever the amount" />
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="accent" icon={Wallet} loading={saving}>
            Save payment
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
