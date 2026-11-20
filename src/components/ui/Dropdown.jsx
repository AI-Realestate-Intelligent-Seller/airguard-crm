import { Children, cloneElement, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/utils/cn';
import { usePopover } from '@/hooks/usePopover';

/**
 * Action menu.
 * <Dropdown trigger={<IconButton icon={MoreHorizontal} label="Actions" />}>
 *   <DropdownItem icon={Eye} onSelect={…}>View</DropdownItem>
 *   <DropdownSeparator />
 *   <DropdownItem danger …>Delete</DropdownItem>
 * </Dropdown>
 */
export default function Dropdown({ trigger, children, placement = 'bottom-end', width = 'w-56', label }) {
  const { open, setOpen, refs, floatingStyles, isPositioned } = usePopover({ placement });
  const menuRef = useRef(null);

  // focus the first item once the menu is in place (hidden elements can't take focus)
  useEffect(() => {
    if (open && isPositioned) menuRef.current?.querySelector('[role="menuitem"]:not([disabled])')?.focus({ preventScroll: true });
  }, [open, isPositioned]);

  const onKeyDown = (e) => {
    const items = [...(menuRef.current?.querySelectorAll('[role="menuitem"]:not([disabled])') || [])];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(i + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(i - 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const triggerEl = cloneElement(trigger, {
    ref: refs.setReference,
    onClick: (e) => {
      e.stopPropagation();
      trigger.props.onClick?.(e);
      setOpen((o) => !o);
    },
    'aria-haspopup': 'menu',
    'aria-expanded': open,
  });

  return (
    <>
      {triggerEl}
      {open &&
        createPortal(
          <div
            ref={(el) => {
              refs.setFloating(el);
              menuRef.current = el;
            }}
            style={floatingStyles}
            role="menu"
            aria-label={label}
            onKeyDown={onKeyDown}
            onClick={(e) => e.stopPropagation()}
            className={cn('z-[60] animate-scale-in overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-pop', width)}
          >
            {Children.map(children, (child) =>
              child?.type === DropdownItem ? cloneElement(child, { onClose: () => setOpen(false) }) : child
            )}
          </div>,
          document.body
        )}
    </>
  );
}

export function DropdownItem({ icon: Icon, children, onSelect, onClose, danger, disabled, shortcut, description }) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={() => {
        onClose?.();
        onSelect?.();
      }}
      className={cn(
        'flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium outline-none',
        'focus:bg-mist-200 disabled:cursor-not-allowed disabled:opacity-45',
        danger ? 'text-danger-700 hover:bg-danger-50 focus:bg-danger-50' : 'text-navy-800 hover:bg-mist-200'
      )}
    >
      {Icon && <Icon className={cn('size-4 shrink-0', danger ? 'text-danger-600' : 'text-navy-500')} aria-hidden />}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{children}</span>
        {description && <span className="block truncate text-xs font-normal text-muted">{description}</span>}
      </span>
      {shortcut && <kbd className="text-[11px] text-subtle">{shortcut}</kbd>}
    </button>
  );
}

export function DropdownSeparator() {
  return <div className="my-1.5 h-px bg-line" role="separator" />;
}

export function DropdownLabel({ children }) {
  return <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wider text-subtle uppercase">{children}</div>;
}
