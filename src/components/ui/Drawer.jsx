import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { useOverlay } from '@/hooks/useOverlay';
import { IconButton } from './Button';

/** Right-hand side sheet for edit forms and detail panels. */
export default function Drawer({ open, onClose, title, description, children, footer, width = 'max-w-lg', initialFocusRef }) {
  const panelRef = useRef(null);
  useOverlay(open, onClose, panelRef, { initialFocusRef });
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 animate-fade-in bg-navy-950/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        tabIndex={-1}
        className={cn('relative flex h-full w-full animate-slide-in-right flex-col bg-surface shadow-pop outline-none', width)}
      >
        <header className="flex items-start gap-3 border-b border-line px-6 py-4">
          <div className="min-w-0 flex-1">
            <h2 id="drawer-title" className="text-lg font-semibold">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
          </div>
          <IconButton icon={X} label="Close" size="sm" onClick={onClose} className="-mr-2" />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <footer className="flex items-center justify-end gap-2 border-t border-line bg-surface-muted px-6 py-3.5">{footer}</footer>}
      </aside>
    </div>,
    document.body
  );
}
