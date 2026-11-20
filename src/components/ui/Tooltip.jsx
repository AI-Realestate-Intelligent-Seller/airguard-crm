import { cloneElement, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useFloating, autoUpdate, offset, flip, shift } from '@floating-ui/react-dom';

/** Small dark hint on hover / focus. Wraps exactly one element. */
export default function Tooltip({ content, children, placement = 'top', delay = 250 }) {
  const [open, setOpen] = useState(false);
  const timer = useRef();
  const { refs, floatingStyles, isPositioned } = useFloating({
    open,
    placement,
    strategy: 'fixed',
    transform: false, // keep positioning independent of the fade-in animation
    whileElementsMounted: autoUpdate,
    middleware: [offset(6), flip(), shift({ padding: 6 })],
  });
  if (!content) return children;

  const show = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(true), delay);
  };
  const hide = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };

  return (
    <>
      {cloneElement(children, {
        ref: refs.setReference,
        onMouseEnter: show,
        onMouseLeave: hide,
        onFocus: show,
        onBlur: hide,
      })}
      {open &&
        createPortal(
          <div ref={refs.setFloating} style={{ ...floatingStyles, visibility: isPositioned ? 'visible' : 'hidden' }} role="tooltip" className="pointer-events-none z-[70] max-w-xs animate-fade-in rounded-md bg-navy-900 px-2 py-1 text-xs font-medium text-white shadow-pop">
            {content}
          </div>,
          document.body
        )}
    </>
  );
}
