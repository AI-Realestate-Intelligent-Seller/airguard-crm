import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Building2, Search, UserPlus, X } from 'lucide-react';
import { Avatar, Button, Field, Input, Spinner } from '@/components/ui';
import { ApiRequests } from '@/service/ApiRequests';
import { usePopover } from '@/hooks/usePopover';
import { usePermission } from '@/hooks/usePermission';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { isEmail } from '@/utils/validation';
import { cn } from '@/utils/cn';
import { personName } from './PersonCell';

export const emptyContactValue = { mode: 'search', contact: null, fields: { firstName: '', lastName: '', email: '', phone: '', organizationName: '' } };

/** API body part: { contactId } for an existing person, { contact } for a new one. */
export const contactPayload = (value) =>
  value.mode === 'new' ? { contact: Object.fromEntries(Object.entries(value.fields).map(([k, v]) => [k, v.trim()])) } : { contactId: value.contact?.id };

/** Returns an error map ({ contact } or { firstName, email }) or {}. */
export const validateContactValue = (value) => {
  if (value.mode === 'new') {
    const e = {};
    if (!value.fields.firstName.trim()) e.firstName = 'First name is required';
    if (value.fields.email.trim() && !isEmail(value.fields.email)) e.email = 'Enter a valid email';
    if (!value.fields.email.trim() && !value.fields.phone.trim()) e.email = 'Add an email or a phone number';
    return e;
  }
  return value.contact ? {} : { contact: 'Choose a customer or add a new one' };
};

/**
 * Pick an existing customer (search) or enter a new one inline.
 * People without customers:read can only add new contacts (matched by email on the server).
 */
export default function ContactPicker({ value, onChange, errors = {}, label = 'Customer' }) {
  const canSearch = usePermission('customers:read');
  const mode = canSearch ? value.mode : 'new';

  const setFields = (patch) => onChange({ ...value, mode: 'new', fields: { ...value.fields, ...patch } });

  if (mode === 'search' && value.contact) {
    const c = value.contact;
    return (
      <FieldShell label={label}>
        <div className="flex items-center gap-3 rounded-lg border border-line-strong bg-white px-3 py-2.5">
          <Avatar user={c} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-semibold text-ink">{personName(c)}</p>
            <p className="truncate text-xs text-muted">{[c.email, c.organization?.name].filter(Boolean).join(' · ') || c.phone}</p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => onChange({ ...value, contact: null })}>
            Change
          </Button>
        </div>
      </FieldShell>
    );
  }

  if (mode === 'search') {
    return (
      <ContactSearch
        label={label}
        error={errors.contact}
        onPick={(contact) => onChange({ ...value, contact })}
        onCreate={(query) => {
          const looksLikeEmail = query.includes('@');
          const [first, ...rest] = looksLikeEmail ? [''] : query.trim().split(/\s+/);
          onChange({ ...value, mode: 'new', fields: { ...value.fields, firstName: first || '', lastName: rest.join(' '), email: looksLikeEmail ? query.trim() : '' } });
        }}
      />
    );
  }

  return (
    <fieldset className="space-y-3 rounded-xl border border-line bg-surface-muted/60 p-4">
      <legend className="-ml-1 flex w-full items-center justify-between px-1 text-[13px] font-medium text-navy-800">
        <span className="flex items-center gap-1.5">
          <UserPlus className="size-3.5" /> New {label.toLowerCase()}
        </span>
      </legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="First name" required error={errors.firstName}>
          <Input value={value.fields.firstName} onChange={(e) => setFields({ firstName: e.target.value })} autoFocus />
        </Field>
        <Field label="Last name" optional>
          <Input value={value.fields.lastName} onChange={(e) => setFields({ lastName: e.target.value })} />
        </Field>
        <Field label="Email" error={errors.email} hint="Existing customers are matched by email">
          <Input type="email" value={value.fields.email} onChange={(e) => setFields({ email: e.target.value })} />
        </Field>
        <Field label="Phone" optional>
          <Input type="tel" value={value.fields.phone} onChange={(e) => setFields({ phone: e.target.value })} />
        </Field>
        <Field label="Organization" optional className="sm:col-span-2">
          <Input icon={Building2} value={value.fields.organizationName} onChange={(e) => setFields({ organizationName: e.target.value })} placeholder="Clinic or company name" />
        </Field>
      </div>
      {canSearch && (
        <button type="button" className="cursor-pointer text-[13px] font-medium text-navy-600 hover:text-ink hover:underline" onClick={() => onChange({ ...value, mode: 'search' })}>
          ← Search existing customers instead
        </button>
      )}
    </fieldset>
  );
}

function ContactSearch({ label, error, onPick, onCreate }) {
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query, 250);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const { open, setOpen, refs, floatingStyles } = usePopover({ matchWidth: true });

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setLoading(true);
    ApiRequests.getContacts({ search: debounced, limit: 8 })
      .then(({ data }) => !cancelled && setResults(data.results))
      .catch(() => !cancelled && setResults([]))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [debounced, open]);

  useEffect(() => setActive(0), [results]);

  const items = [...results.map((c) => ({ type: 'contact', c })), { type: 'create' }];
  const choose = (item) => {
    setOpen(false);
    if (item.type === 'create') onCreate(query);
    else onPick(item.c);
  };

  const onKeyDown = (e) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(items[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <FieldShell label={label} error={error}>
      <div ref={refs.setReference}>
        <Input
          icon={Search}
          value={query}
          placeholder="Search by name, email, phone or organization…"
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          trailing={query ? <button type="button" aria-label="Clear" onClick={() => setQuery('')} className="cursor-pointer rounded p-1 text-subtle hover:text-ink"><X className="size-3.5" /></button> : null}
        />
        {open &&
          createPortal(
            <div ref={refs.setFloating} style={floatingStyles} className="z-[70] animate-scale-in overflow-hidden overflow-y-auto rounded-xl border border-line bg-white p-1 shadow-pop" role="listbox">
              {loading && !results.length && (
                <div className="flex items-center gap-2 px-3 py-3 text-[13px] text-muted">
                  <Spinner className="size-4" /> Searching…
                </div>
              )}
              {!loading && !results.length && debounced && <p className="px-3 py-2.5 text-[13px] text-muted">No customers match “{debounced}”.</p>}
              {items.map((item, i) => (
                <button
                  key={item.type === 'create' ? 'create' : item.c.id}
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(item)}
                  className={cn(
                    'flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13px]',
                    i === active && 'bg-mist-100',
                    item.type === 'create' && 'mt-1 border-t border-line pt-2.5 font-medium text-navy-800'
                  )}
                >
                  {item.type === 'create' ? (
                    <>
                      <span className="flex size-8 items-center justify-center rounded-full bg-aqua-50 text-aqua-700">
                        <UserPlus className="size-4" />
                      </span>
                      {query.trim() ? `Add “${query.trim()}” as a new customer` : 'Add a new customer'}
                    </>
                  ) : (
                    <>
                      <Avatar user={item.c} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-ink">{personName(item.c)}</span>
                        <span className="block truncate text-xs text-muted">{[item.c.email || item.c.phone, item.c.organization?.name].filter(Boolean).join(' · ')}</span>
                      </span>
                    </>
                  )}
                </button>
              ))}
            </div>,
            document.body
          )}
      </div>
    </FieldShell>
  );
}

/** Label + error around a composite control (Field would pass its aria props to a <div>). */
function FieldShell({ label, error, children }) {
  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-1 text-[13px] font-medium text-navy-800">
        {label}
        <span className="text-danger-600" aria-hidden>*</span>
      </p>
      {children}
      {error && <p className="animate-fade-in text-xs font-medium text-danger-700">{error}</p>}
    </div>
  );
}
