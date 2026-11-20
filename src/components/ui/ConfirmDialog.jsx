import { useEffect, useState } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';
import Modal, { ModalBody, ModalFooter } from './Modal';
import Button from './Button';
import { Input } from './Field';
import { cn } from '@/utils/cn';

/**
 * Confirmation step for destructive or important actions.
 * Pass `confirmText` (e.g. the user's email) to require typing it first.
 */
export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  tone = 'danger',
  loading,
  confirmText,
  children,
}) {
  const [typed, setTyped] = useState('');
  useEffect(() => {
    if (open) setTyped('');
  }, [open]);

  const blocked = confirmText && typed.trim().toLowerCase() !== confirmText.toLowerCase();
  const Icon = tone === 'danger' ? AlertTriangle : HelpCircle;

  return (
    <Modal open={open} onClose={onClose} size="sm" hideClose>
      <ModalBody className="pt-6">
        <div className="flex gap-4">
          <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', tone === 'danger' ? 'bg-danger-100 text-danger-700' : 'bg-navy-50 text-navy-700')}>
            <Icon className="size-5" />
          </span>
          <div className="min-w-0 flex-1 space-y-2">
            <h2 className="text-base font-semibold">{title}</h2>
            {description && <div className="text-[13px] leading-relaxed text-muted">{description}</div>}
            {children}
            {confirmText && (
              <div className="space-y-1.5 pt-2">
                <label className="text-xs font-medium text-navy-700" htmlFor="confirm-text">
                  Type <span className="rounded bg-mist-200 px-1 py-0.5 font-mono text-[11px] text-ink">{confirmText}</span> to confirm
                </label>
                <Input id="confirm-text" size="sm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" data-autofocus />
              </div>
            )}
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading} disabled={blocked}>
          {confirmLabel}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
