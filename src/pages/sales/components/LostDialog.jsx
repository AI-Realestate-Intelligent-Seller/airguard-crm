import { useEffect, useState } from 'react';
import { ThumbsDown } from 'lucide-react';
import { Button, Field, Modal, ModalBody, ModalFooter, Select, Textarea } from '@/components/ui';
import { useOptions } from '@/hooks/useOptions';

/** Ask why a deal was lost (required) before closing it. onConfirm({ lostReason, lostNote }). */
export default function LostDialog({ open, deal, onClose, onConfirm, loading }) {
  const reasons = useOptions('dealLostReasons');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setNote('');
      setError('');
    }
  }, [open]);

  const submit = () => {
    if (!reason) return setError('Pick why the deal was lost');
    return onConfirm({ lostReason: reason, lostNote: note.trim() || null });
  };

  return (
    <Modal open={open} onClose={onClose} icon={ThumbsDown} title={`Mark ${deal?.reference || 'deal'} lost?`} description="It leaves the board and moves to the closed deals. You can reopen it later.">
      <ModalBody className="space-y-4">
        <Field label="Why was it lost?" required error={error}>
          <Select value={reason} onChange={(v) => { setReason(v); setError(''); }} options={reasons} placeholder="Choose a reason" error={error} aria-label="Lost reason" />
        </Field>
        <Field label="Note" optional>
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Budget moved to next year, check back in March" />
        </Field>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="danger" onClick={submit} loading={loading}>
          Mark lost
        </Button>
      </ModalFooter>
    </Modal>
  );
}
