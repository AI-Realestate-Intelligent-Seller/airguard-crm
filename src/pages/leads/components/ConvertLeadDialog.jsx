import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { Button, Field, Input, Modal, ModalBody, ModalFooter, Textarea } from '@/components/ui';
import { StaffSelect, personName } from '@/components/records';

/** "Send to sales": opens a deal at Qualified. Leave the owner empty to give it to the next sales rep in turn. */
export default function ConvertLeadDialog({ open, lead, onClose, onConfirm, loading }) {
  const [form, setForm] = useState({ ownerId: null, title: '', value: '', notes: '' });

  useEffect(() => {
    if (open) setForm({ ownerId: null, title: '', value: '', notes: '' });
  }, [open]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const who = lead?.contact?.organization?.name || personName(lead?.contact);

  return (
    <Modal open={open} onClose={onClose} icon={Send} title={`Send ${lead?.reference || 'lead'} to sales?`} description={`A deal for ${who || 'this lead'} opens at Qualified and the owner is emailed. The lead is marked "Sent to sales".`}>
      <ModalBody className="space-y-4">
        <Field label="Sales owner" hint="Empty: the next sales rep in turn">
          <StaffSelect permission="sales:update" value={form.ownerId} onChange={(v) => set({ ownerId: v })} placeholder="Next sales rep in turn" aria-label="Sales owner" />
        </Field>
        <Field label="Deal name" optional>
          <Input value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={200} placeholder={lead?.interest ? `${lead.interest} · ${who}` : who} />
        </Field>
        <Field label="Estimated value (USD)" optional>
          <Input type="number" min="0" step="any" inputMode="decimal" value={form.value} onChange={(e) => set({ value: e.target.value })} placeholder="0" className="tabular" />
        </Field>
        <Field label="Handover note" optional hint="Defaults to the lead's notes">
          <Textarea rows={3} value={form.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={10000} placeholder="What they need, budget, timing" />
        </Field>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="accent"
          icon={Send}
          loading={loading}
          onClick={() =>
            onConfirm({
              ownerId: form.ownerId,
              ...(form.title.trim() && { title: form.title.trim() }),
              ...(form.value !== '' && { value: Number(form.value) }),
              ...(form.notes.trim() && { notes: form.notes.trim() }),
            })
          }
        >
          Send to sales
        </Button>
      </ModalFooter>
    </Modal>
  );
}
