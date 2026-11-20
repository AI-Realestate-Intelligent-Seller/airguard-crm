import { forwardRef, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';
import { cn } from '@/utils/cn';
import { usePopover } from '@/hooks/usePopover';

/**
 * Custom select (listbox) with rich options.
 * options: [{ value, label, description?, dot?: 'bg-…' , icon? }]
 * Set `searchable` for long lists. `size="sm"` for toolbars.
 */
const Select = forwardRef(function Select(
  { value, onChange, options = [], placeholder = 'Select…', searchable, error, disabled, size = 'md', className, id, renderValue, 'aria-label': ariaLabel, ...aria },
  forwardedRef
) {
  const { open, setOpen, refs, floatingStyles, isPositioned } = usePopover({ matchWidth: true });
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef(null);
  const listId = useId();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => `${o.label} ${o.description ?? ''}`.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // move focus in once the list is positioned (hidden elements can't take focus)
  useEffect(() => {
    if (!open || !isPositioned) return;
    if (searchable) refs.floating.current?.querySelector('input')?.focus({ preventScroll: true });
    else listRef.current?.focus({ preventScroll: true });
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [open, isPositioned]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (opt) => {
    onChange?.(opt.value, opt);
    setOpen(false);
    refs.reference.current?.focus();
  };

  const onKeyDown = (e) => {
    if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[active]) choose(filtered[active]);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  return (
    <>
      <button
        ref={(el) => {
          refs.setReference(el);
          if (typeof forwardedRef === 'function') forwardedRef(el);
          else if (forwardedRef) forwardedRef.current = el;
        }}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onKeyDown}
        {...aria}
        className={cn(
          'flex w-full cursor-pointer items-center gap-2 rounded-lg border bg-white text-left text-ink transition-shadow',
          'focus:border-navy-400 focus:shadow-ring focus:outline-none disabled:cursor-not-allowed disabled:bg-mist-100',
          error ? 'border-danger-500' : 'border-line-strong hover:border-navy-300',
          size === 'sm' ? 'h-8 px-2.5 text-[13px]' : 'h-10 px-3 text-[13.5px]',
          open && 'border-navy-400 shadow-ring',
          className
        )}
      >
        {selected?.dot && <span className={cn('size-2 shrink-0 rounded-full', selected.dot)} />}
        {selected?.icon && <selected.icon className="size-4 shrink-0 text-navy-500" />}
        <span className={cn('min-w-0 flex-1 truncate', !selected && 'text-subtle')}>{selected ? (renderValue ? renderValue(selected) : selected.label) : placeholder}</span>
        <ChevronDown className={cn('size-4 shrink-0 text-navy-400 transition-transform', open && 'rotate-180')} />
      </button>

      {open &&
        createPortal(
          <div ref={refs.setFloating} style={floatingStyles} className="z-[60] flex animate-scale-in flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
            {searchable && (
              <div className="border-b border-line p-1.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-subtle" />
                  <input
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setActive(0);
                    }}
                    onKeyDown={onKeyDown}
                    placeholder="Search…"
                    aria-label="Search options"
                    className="h-8 w-full rounded-md bg-mist-100 pr-2 pl-8 text-[13px] outline-none placeholder:text-subtle focus:bg-mist-200"
                  />
                </div>
              </div>
            )}
            <ul ref={listRef} id={listId} role="listbox" tabIndex={-1} onKeyDown={onKeyDown} className="min-h-0 flex-1 overflow-y-auto p-1.5 outline-none" aria-activedescendant={filtered[active] ? `${listId}-${active}` : undefined}>
              {filtered.length === 0 && <li className="px-2.5 py-6 text-center text-[13px] text-muted">No matches</li>}
              {filtered.map((opt, i) => {
                const isSelected = opt.value === value;
                return (
                  <li
                    key={String(opt.value)}
                    id={`${listId}-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(opt)}
                    className={cn('flex cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-[13px]', i === active && 'bg-mist-200', isSelected && 'font-medium')}
                  >
                    {opt.dot && <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', opt.dot)} />}
                    {opt.icon && <opt.icon className="mt-0.5 size-4 shrink-0 text-navy-500" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-ink">{opt.label}</span>
                      {opt.description && <span className="mt-0.5 block text-xs leading-snug text-muted">{opt.description}</span>}
                    </span>
                    {isSelected && <Check className="mt-0.5 size-4 shrink-0 text-brand-600" />}
                  </li>
                );
              })}
            </ul>
          </div>,
          document.body
        )}
    </>
  );
});

export default Select;
