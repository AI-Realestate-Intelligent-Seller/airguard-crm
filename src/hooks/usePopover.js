import { useCallback, useEffect, useState } from 'react';
import { useFloating, autoUpdate, offset, flip, shift, size as sizeMiddleware } from '@floating-ui/react-dom';

/**
 * Anchored popover (menus, selects, tooltips) rendered in a portal so table
 * overflow never clips it. Closes on outside click and Escape.
 */
export function usePopover({ placement = 'bottom-start', matchWidth = false, offset: gap = 6 } = {}) {
  const [open, setOpen] = useState(false);
  const { refs, floatingStyles: computed, placement: finalPlacement, isPositioned } = useFloating({
    open,
    placement,
    strategy: 'fixed',
    // Position with top/left, not transform: the open animation (animate-scale-in) animates
    // `transform`, which would override a transform-based position while it runs.
    transform: false,
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(gap),
      flip({ padding: 8 }),
      shift({ padding: 8 }),
      sizeMiddleware({
        padding: 8,
        apply({ rects, availableHeight, elements }) {
          Object.assign(elements.floating.style, {
            maxHeight: `${Math.max(160, availableHeight)}px`,
            ...(matchWidth && { minWidth: `${rects.reference.width}px` }),
          });
        },
      }),
    ],
  });

  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((o) => !o), []);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      const ref = refs.reference.current;
      const fl = refs.floating.current;
      if (fl?.contains(e.target) || (ref instanceof Element && ref.contains(e.target))) return;
      setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        if (refs.reference.current instanceof HTMLElement) refs.reference.current.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open, refs]);

  // Until floating-ui has measured the trigger, the popover sits at top:0/left:0.
  // Keep it invisible for that first frame so it never flashes in the corner.
  const floatingStyles = { ...computed, visibility: isPositioned ? 'visible' : 'hidden' };

  return { open, setOpen, close, toggle, refs, floatingStyles, isPositioned, placement: finalPlacement };
}
