import { Building2, Mail, Phone } from 'lucide-react';
import { Avatar, CopyButton } from '@/components/ui';
import { personName } from './PersonCell';

/** Customer summary for record side panels. */
export default function ContactCard({ contact, footer }) {
  if (!contact) return null;
  return (
    <div className="rounded-xl border border-line bg-surface">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <Avatar user={contact} size="md" />
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{personName(contact)}</p>
          <p className="truncate text-[12.5px] text-muted">{[contact.jobTitle, contact.organization?.name].filter(Boolean).join(' · ') || 'Customer'}</p>
        </div>
      </div>
      <ul className="space-y-2 px-4 py-3 text-[13px]">
        {contact.email && (
          <li className="flex items-center gap-2">
            <Mail className="size-3.5 shrink-0 text-subtle" />
            <a href={`mailto:${contact.email}`} className="min-w-0 flex-1 truncate text-navy-700 hover:text-ink hover:underline">
              {contact.email}
            </a>
            <CopyButton value={contact.email} label="Copy email" />
          </li>
        )}
        {contact.phone && (
          <li className="flex items-center gap-2">
            <Phone className="size-3.5 shrink-0 text-subtle" />
            <a href={`tel:${contact.phone}`} className="min-w-0 flex-1 truncate text-navy-700 hover:text-ink hover:underline">
              {contact.phone}
            </a>
            <CopyButton value={contact.phone} label="Copy phone" />
          </li>
        )}
        {contact.organization && (
          <li className="flex items-center gap-2 text-navy-700">
            <Building2 className="size-3.5 shrink-0 text-subtle" />
            <span className="truncate">{contact.organization.name}</span>
          </li>
        )}
        {!contact.email && !contact.phone && <li className="text-subtle">No contact details</li>}
      </ul>
      {footer && <div className="border-t border-line px-4 py-2.5">{footer}</div>}
    </div>
  );
}
