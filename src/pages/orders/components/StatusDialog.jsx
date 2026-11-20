import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CircleCheck, CircleSlash, Undo2 } from 'lucide-react';
import { Button, Checkbox, Field, Modal, ModalBody, ModalFooter, Textarea } from '@/components/ui';
import { setOrderStatusAsyncThunk } from '@/redux/pagesSlices/orderSlice';
import { optionLabel, useOptions } from '@/hooks/useOptions';

const COPY = {
  confirmed: { icon: CircleCheck, title: 'Confirm order', button: 'Confirm order', email: 'Email the customer an order confirmation', variant: 'accent' },
  cancelled: { icon: CircleSlash, title: 'Cancel order', button: 'Cancel order', email: 'Email the customer that the order is cancelled', reason: true, variant: 'danger' },
  returned: { icon: Undo2, title: 'Mark as returned', button: 'Mark returned', variant: 'danger' },
};

/** Status changes that deserve a step: confirm / cancel (optional email) and returned. */
export const needsDialog = (status) => !!COPY[status];

export default function StatusDialog({ order, status, onClose }) {
  const dispatch = useDispatch();
  const statuses = useOptions('orderStatuses');
  const saving = useSelector((s) => s.orders.loadings.setOrderStatus);
  const copy = COPY[status];
  const canEmail = !!order.contact?.email;
  const [reason, setReason] = useState('');
  const [notify, setNotify] = useState(canEmail);

  useEffect(() => {
    if (status) {
      setReason('');
      setNotify(canEmail && !!copy?.email);
    }
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!copy) return null;
  const save = async (e) => {
    e.preventDefault();
    const r = await dispatch(setOrderStatusAsyncThunk({ id: order.id, status, reason: copy.reason ? reason : undefined, notifyCustomer: !!copy.email && notify, label: optionLabel(statuses, status).toLowerCase() }));
    if (!r.error) onClose();
  };

  return (
    <Modal open={!!status} onClose={onClose} icon={copy.icon} title={`${copy.title} ${order.reference}?`}>
      <form onSubmit={save}>
        <ModalBody className="space-y-4">
          {status === 'cancelled' && order.amountPaid > 0 && <p className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900 ring-1 ring-amber-200">The customer has paid part of this order. Record the refund under Payment once it's done.</p>}
          {copy.reason && (
            <Field label="Reason" optional hint={notify ? 'Included in the email to the customer' : 'Kept in the order history'}>
              <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} data-autofocus placeholder="e.g. Customer changed their mind" />
            </Field>
          )}
          {status === 'returned' && <p className="text-[13.5px] text-navy-700">Use this when the customer sends the products back. Record a refund under Payment if you give the money back.</p>}
          {copy.email && <Checkbox checked={notify} onChange={setNotify} disabled={!canEmail} label={copy.email} description={canEmail ? order.contact.email : 'The customer has no email address'} />}
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" onClick={onClose}>
            Back
          </Button>
          <Button type="submit" variant={copy.variant} loading={saving}>
            {copy.button}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
