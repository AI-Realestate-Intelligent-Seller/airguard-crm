import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { useOverlay } from '@/hooks/useOverlay';
import { IconButton } from './Button';

const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };

/**
 * Centered dialog. Compose with <ModalBody>/<ModalFooter> or pass `footer`.
 */
export default function Modal({ open, onClose, title, description, icon: Icon, size = 'md', children, footer, initialFocusRef, className, hideClose }) {
  const panelRef = useRef(null);
  useOverlay(open, onClose, panelRef, { initialFocusRef });
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div className="absolute inset-0 animate-fade-in bg-navy-950/45 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
        className={cn(
          'relative flex max-h-[92vh] w-full animate-scale-in flex-col overflow-hidden rounded-t-2xl bg-surface shadow-pop outline-none sm:rounded-2xl',
          widths[size],
          className
        )}
      >
        {(title || !hideClose) && (
          <div className="flex items-start gap-3 px-6 pt-5 pb-3">
            {Icon && (
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mist-200 text-navy-800">
                <Icon className="size-5" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              {title && (
                <h2 id="modal-title" className="text-lg font-semibold">
                  {title}
                </h2>
              )}
              {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
            </div>
            {!hideClose && <IconButton icon={X} label="Close" size="sm" onClick={onClose} className="-mt-1 -mr-2" />}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && <ModalFooter>{footer}</ModalFooter>}
      </div>
    </div>,
    document.body
  );
}

export function ModalBody({ className, children }) {
  return <div className={cn('px-6 pt-1 pb-5', className)}>{children}</div>;
}

export function ModalFooter({ className, children }) {
  return <div className={cn('flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-muted px-6 py-3.5', className)}>{children}</div>;
}
