import { useEffect, useRef } from 'react';

const isTyping = (el) => el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

/**
 * useHotkey('/', focusSearch)  ·  useHotkey('mod+k', openPalette, { allowInInputs: true })
 * "mod" = ⌘ on macOS, Ctrl elsewhere.
 */
export function useHotkey(combo, handler, { allowInInputs = false, enabled = true } = {}) {
  const ref = useRef(handler);
  ref.current = handler;

  useEffect(() => {
    if (!enabled) return undefined;
    const parts = combo.toLowerCase().split('+');
    const key = parts.pop();
    const needsMod = parts.includes('mod');
    const onKey = (e) => {
      if (!allowInInputs && isTyping(document.activeElement)) return;
      if (e.key.toLowerCase() !== key) return;
      if (needsMod !== (e.metaKey || e.ctrlKey)) return;
      if (document.querySelector('[aria-modal="true"]') && !allowInInputs) return;
      e.preventDefault();
      ref.current(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [combo, allowInInputs, enabled]);
}
