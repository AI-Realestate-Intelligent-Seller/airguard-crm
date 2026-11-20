import { useEffect, useMemo, useState } from 'react';
import { Building2, Mail, Plus, Search, UserPlus, Users, X } from 'lucide-react';
import { Avatar, Badge, Button, Field, IconButton, Input } from '@/components/ui';
import { ApiRequests } from '@/service/ApiRequests';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { usePopover } from '@/hooks/usePopover';
import { isEmail } from '@/utils/validation';
import { cn } from '@/utils/cn';
import { personName } from './PersonCell';

/**
 * Meeting members: customers (existing or new), AirGuard team members with a CRM account, and
 * team members invited by email who join from outside the CRM (guests).
 * Value: [{ kind: 'customer', contact } | { kind: 'new', key, fields } | { kind: 'staff', user } | { kind: 'guest', key, guest: { email, name } }].
 * The first customer is the main contact.
 */

const EMPTY_FIELDS = { firstName: '', lastName: '', email: '', phone: '', organizationName: '' };
const keyOf = (m) => ({ staff: () => `u:${m.user.id}`, customer: () => `c:${m.contact.id}`, guest: () => `g:${m.key}` })[m.kind]?.() ?? `n:${m.key}`;
const isTeam = (m) => m.kind === 'staff' || m.kind === 'guest';
let seq = 0;
const newKey = () => `${Date.now()}-${(seq += 1)}`;

/** Deal / lead API value (contacts, main first) → customers-only picker value. */
export const customersFromRecord = (record) => (record?.contacts?.length ? record.contacts : record?.contact ? [record.contact] : []).map((contact) => ({ kind: 'customer', contact }));

/** Booking API value → picker value. */
export const membersFromBooking = (booking) =>
  (booking?.members || []).map((m) => {
    if (m.kind === 'staff') return { kind: 'staff', user: m.user };
    if (m.kind === 'guest') return { kind: 'guest', key: m.id, guest: { email: m.guest.email || '', name: m.guest.name || '' } };
    return { kind: 'customer', contact: m.contact };
  });

/** Distinct email addresses among a booking's members (who the meeting emails reach). */
export const memberEmails = (booking) => [...new Set((booking?.members || []).map((m) => (m.contact || m.user || m.guest)?.email?.toLowerCase()).filter(Boolean))];

/** Picker value → API `members`. */
export const membersPayload = (members) =>
  members.map((m) => {
    if (m.kind === 'staff') return { userId: m.user.id };
    if (m.kind === 'customer') return { contactId: m.contact.id };
    if (m.kind === 'guest') return { guest: { email: m.guest.email.trim().toLowerCase(), name: m.guest.name.trim() } };
    return { contact: Object.fromEntries(Object.entries(m.fields).map(([k, v]) => [k, v.trim()])) };
  });

/** { members } when no customer, or { [newKey]: message } for incomplete new customers; {} when fine. */
export const validateMembers = (members) => {
  const errors = {};
  if (!members.some((m) => !isTeam(m))) errors.members = 'Add at least one customer';
  members
    .filter((m) => m.kind === 'guest')
    .forEach((m) => {
      if (!m.guest.email.trim()) errors[m.key] = 'Enter their email address';
      else if (!isEmail(m.guest.email.trim())) errors[m.key] = 'Enter a valid email';
    });
  members
    .filter((m) => m.kind === 'new')
    .forEach((m) => {
      if (!m.fields.firstName.trim()) errors[m.key] = 'First name is required';
      else if (m.fields.email.trim() && !isEmail(m.fields.email)) errors[m.key] = 'Enter a valid email';
      else if (!m.fields.email.trim() && !m.fields.phone.trim()) errors[m.key] = 'Add an email or a phone number';
    });
  return errors;
};

function NewCustomerFields({ member, onChange, error }) {
  const set = (patch) => onChange({ ...member, fields: { ...member.fields, ...patch } });
  return (
    <div className="grid gap-3 rounded-lg bg-mist-50 p-3 ring-1 ring-line sm:grid-cols-2">
      <Field label="First name" required>
        <Input value={member.fields.firstName} onChange={(e) => set({ firstName: e.target.value })} autoFocus />
      </Field>
      <Field label="Last name" optional>
        <Input value={member.fields.lastName} onChange={(e) => set({ lastName: e.target.value })} />
      </Field>
      <Field label="Email">
        <Input type="email" value={member.fields.email} onChange={(e) => set({ email: e.target.value })} />
      </Field>
      <Field label="Phone" optional>
        <Input value={member.fields.phone} onChange={(e) => set({ phone: e.target.value })} />
      </Field>
      <Field label="Organization" optional className="sm:col-span-2">
        <Input value={member.fields.organizationName} onChange={(e) => set({ organizationName: e.target.value })} />
      </Field>
      {error && <p className="text-xs font-medium text-danger-700 sm:col-span-2">{error}</p>}
    </div>
  );
}

function GuestFields({ member, onChange, error }) {
  const set = (patch) => onChange({ ...member, guest: { ...member.guest, ...patch } });
  return (
    <div className="grid gap-3 rounded-lg bg-mist-50 p-3 ring-1 ring-line sm:grid-cols-2">
      <Field label="Email" required>
        <Input type="email" value={member.guest.email} onChange={(e) => set({ email: e.target.value })} placeholder="name@airguardhealth.com" autoFocus={!member.guest.email} />
      </Field>
      <Field label="Name" optional>
        <Input value={member.guest.name} onChange={(e) => set({ name: e.target.value })} placeholder="Used in the greeting" autoFocus={!!member.guest.email && !member.guest.name} />
      </Field>
      {error && <p className="text-xs font-medium text-danger-700 sm:col-span-2">{error}</p>}
    </div>
  );
}

function MemberRow({ member, main, onRemove, onChange, onMakeMain, error, disabled }) {
  const isStaff = member.kind === 'staff';
  const isGuest = member.kind === 'guest';
  const person = isStaff ? member.user : member.kind === 'customer' ? member.contact : isGuest ? { firstName: member.guest.name, email: member.guest.email } : member.fields;
  const detail = isStaff
    ? [member.user.jobTitle, member.user.email].filter(Boolean).join(' · ')
    : member.kind === 'customer'
      ? [member.contact.email || member.contact.phone, member.contact.organization?.name].filter(Boolean).join(' · ')
      : isGuest
        ? 'Invited by email · joins from outside the CRM'
        : 'New customer';
  return (
    <li className="space-y-2 py-2.5">
      <div className="flex items-center gap-3">
        <Avatar user={person?.firstName || person?.email ? { ...person, firstName: person.firstName || person.email } : { firstName: '?' }} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-[13.5px] font-medium text-ink">
            {personName(person) || (isGuest ? 'Team member by email' : 'New customer')}
            {main && <span className="text-[11px] font-normal text-muted">· main contact</span>}
          </p>
          <p className="truncate text-xs text-muted">{detail}</p>
        </div>
        {onMakeMain && !main && !disabled && (
          <Button size="xs" variant="ghost" onClick={onMakeMain} className="text-[12px]">
            Make main
          </Button>
        )}
        <Badge size="sm" tone={isStaff || isGuest ? 'navy' : 'accent'}>
          {isGuest && <Mail className="size-3" />}
          {isStaff || isGuest ? 'Team' : 'Customer'}
        </Badge>
        {!disabled && <IconButton icon={X} label={`Remove ${personName(person) || 'member'}`} size="xs" onClick={onRemove} />}
      </div>
      {member.kind === 'new' && <NewCustomerFields member={member} onChange={onChange} error={error} />}
      {isGuest && member.editable && <GuestFields member={member} onChange={onChange} error={error} />}
      {isGuest && !member.editable && error && <p className="text-xs font-medium text-danger-700">{error}</p>}
    </li>
  );
}

/** Search customers and team members in one box; results are grouped. customersOnly hides the team. */
function MemberSearch({ exclude, onAdd, onCreate, onInvite, customersOnly }) {
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query, 250);
  const [contacts, setContacts] = useState([]);
  const [staff, setStaff] = useState([]);
  const { open, setOpen, refs, floatingStyles } = usePopover({ matchWidth: true });

  useEffect(() => {
    if (customersOnly) return;
    ApiRequests.getStaff()
      .then(({ data }) => setStaff(data))
      .catch(() => setStaff([]));
  }, [customersOnly]);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    ApiRequests.getContacts({ search: debounced, limit: 6 })
      .then(({ data }) => !cancelled && setContacts(data.results))
      .catch(() => !cancelled && setContacts([]));
    return () => {
      cancelled = true;
    };
  }, [debounced, open]);

  const q = query.trim().toLowerCase();
  const team = useMemo(() => staff.filter((u) => !exclude.has(`u:${u.id}`) && (!q || `${u.fullName} ${u.email} ${u.jobTitle || ''}`.toLowerCase().includes(q))).slice(0, 6), [staff, exclude, q]);
  const customers = contacts.filter((c) => !exclude.has(`c:${c.id}`));
  const typedEmail = isEmail(query.trim()) ? query.trim().toLowerCase() : '';
  const staffWithEmail = typedEmail && staff.find((u) => u.email?.toLowerCase() === typedEmail);

  const pick = (member) => {
    onAdd(member);
    setQuery('');
    setOpen(false);
  };

  return (
    <div ref={refs.setReference}>
      <Input
        icon={Search}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        placeholder={customersOnly ? 'Add customers: search by name, email or practice…' : 'Add people: search customers or team members…'}
        aria-label={customersOnly ? 'Add customers' : 'Add members'}
        aria-expanded={open}
        role="combobox"
      />
      {open && (
        <div ref={refs.setFloating} style={floatingStyles} className="z-50 max-h-80 animate-scale-in overflow-y-auto rounded-xl border border-line bg-white p-1.5 shadow-pop" role="listbox" aria-label="People">
          <p className="px-2 pt-1 pb-1 text-[10.5px] font-semibold tracking-wider text-navy-500 uppercase">Customers</p>
          {customers.map((c) => (
            <button key={c.id} type="button" role="option" aria-selected="false" onMouseDown={(e) => e.preventDefault()} onClick={() => pick({ kind: 'customer', contact: c })} className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-mist-100">
              <Avatar user={c} size="xs" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-ink">{personName(c)}</span>
                <span className="flex items-center gap-1 truncate text-[11.5px] text-muted">
                  {c.email || c.phone}
                  {c.organization?.name && (
                    <>
                      <Building2 className="size-3" /> {c.organization.name}
                    </>
                  )}
                </span>
              </span>
            </button>
          ))}
          <button
            type="button"
            role="option"
            aria-selected="false"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onCreate(query);
              setQuery('');
              setOpen(false);
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] font-medium text-brand-700 hover:bg-brand-50"
          >
            <UserPlus className="size-4" />
            {query.trim() ? `Add “${query.trim()}” as a new customer` : 'Add a new customer'}
          </button>
          {!customersOnly && (
          <>
          <p className="mt-1 border-t border-line px-2 pt-2 pb-1 text-[10.5px] font-semibold tracking-wider text-navy-500 uppercase">AirGuard team</p>
          {team.length > 0 && (
            <>
              {team.map((u) => (
                <button key={u.id} type="button" role="option" aria-selected="false" onMouseDown={(e) => e.preventDefault()} onClick={() => pick({ kind: 'staff', user: u })} className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-mist-100">
                  <Avatar user={u} size="xs" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-ink">{u.fullName}</span>
                    <span className="block truncate text-[11.5px] text-muted">{[u.jobTitle, u.role?.name].filter(Boolean).join(' · ')}</span>
                  </span>
                  <Plus className="size-3.5 text-subtle" />
                </button>
              ))}
            </>
          )}
          {!staffWithEmail && (
            <button
              type="button"
              role="option"
              aria-selected="false"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onInvite(typedEmail);
                setQuery('');
                setOpen(false);
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-brand-50"
            >
              <span className="flex size-6 items-center justify-center rounded-full bg-navy-100 text-navy-700">
                <Mail className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-brand-700">{typedEmail ? `Invite ${typedEmail} by email` : 'Invite a team member by email'}</span>
                <span className="block truncate text-[11.5px] text-muted">For colleagues without a CRM account; they get the meeting emails</span>
              </span>
            </button>
          )}
          </>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Members field: list + search. `errors` from validateMembers.
 * customersOnly: just customers (deals, leads), with "Make main" to choose the main contact.
 */
export default function MembersPicker({ value = [], onChange, errors = {}, label = 'Members', customersOnly = false, hint, disabled = false, required = true }) {
  const exclude = useMemo(() => new Set(value.map(keyOf)), [value]);
  const mainIndex = value.findIndex((m) => !isTeam(m));
  const customers = value.filter((m) => !isTeam(m)).length;
  const team = value.length - customers;

  const add = (member) => onChange([...value, member]);
  const create = (query) => {
    const [first, ...rest] = query.trim().split(/\s+/);
    const looksLikeEmail = isEmail(query.trim());
    add({ kind: 'new', key: newKey(), fields: { ...EMPTY_FIELDS, firstName: looksLikeEmail ? '' : first || '', lastName: looksLikeEmail ? '' : rest.join(' '), email: looksLikeEmail ? query.trim() : '' } });
  };

  const invite = (email) => {
    const existing = value.find((m) => m.kind === 'guest' && email && m.guest.email.trim().toLowerCase() === email);
    if (!existing) add({ kind: 'guest', key: newKey(), editable: true, guest: { email, name: '' } });
  };

  return (
    <section className="space-y-2">
      <div className="flex items-end justify-between gap-3">
        <p className="flex items-center gap-1 text-[13px] font-medium text-navy-800">
          <Users className="size-4 text-navy-500" /> {label} {required && <span className="text-danger-600" aria-hidden>*</span>}
        </p>
        {value.length > 0 && (
          <p className="text-xs text-muted">
            {customers} {customers === 1 ? 'customer' : 'customers'}
            {!customersOnly && ` · ${team} from the team`}
          </p>
        )}
      </div>
      {value.length > 0 && (
        <ul className="divide-y divide-line rounded-xl px-3 ring-1 ring-line">
          {value.map((m, i) => (
            <MemberRow
              key={keyOf(m)}
              member={m}
              main={i === mainIndex}
              error={m.kind === 'new' ? errors[m.key] : undefined}
              onRemove={() => onChange(value.filter((_, j) => j !== i))}
              onChange={(next) => onChange(value.map((x, j) => (j === i ? next : x)))}
              onMakeMain={customersOnly ? () => onChange([m, ...value.filter((_, j) => j !== i)]) : undefined}
              disabled={disabled}
            />
          ))}
        </ul>
      )}
      {!disabled && <MemberSearch exclude={exclude} onAdd={add} onCreate={create} onInvite={invite} customersOnly={customersOnly} />}
      {errors.members ? (
        <p className={cn('text-xs font-medium text-danger-700')}>{errors.members}</p>
      ) : (
        <p className="text-xs text-muted">{hint || (customersOnly ? 'Add everyone asking together. The main contact is used for orders and emails.' : 'Everyone listed gets the meeting emails. The first customer is the main contact.')}</p>
      )}
      {!value.length && !disabled && (
        <Button size="sm" variant="ghost" icon={UserPlus} onClick={() => create('')}>
          Add a new customer
        </Button>
      )}
    </section>
  );
}
