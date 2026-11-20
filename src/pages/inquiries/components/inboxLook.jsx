import { Briefcase, Building2, Globe, Handshake, Inbox, Mail, Megaphone, MessagesSquare, PackageSearch, Stethoscope, Truck, Wrench } from 'lucide-react';
import { cn } from '@/utils/cn';

/** Inbox icon names (stored on the inbox) → lucide components. Keep in sync with backend enums.inboxIcons. */
export const INBOX_ICONS = {
  inbox: Inbox,
  'package-search': PackageSearch,
  truck: Truck,
  handshake: Handshake,
  mail: Mail,
  'messages-square': MessagesSquare,
  'building-2': Building2,
  stethoscope: Stethoscope,
  megaphone: Megaphone,
  wrench: Wrench,
  globe: Globe,
  briefcase: Briefcase,
};

/** Soft tile + text color per inbox color. */
export const INBOX_COLORS = {
  navy: 'bg-navy-100 text-navy-800',
  sky: 'bg-sky-100 text-sky-700',
  emerald: 'bg-emerald-100 text-emerald-700',
  violet: 'bg-violet-100 text-violet-700',
  amber: 'bg-amber-100 text-amber-700',
  rose: 'bg-rose-100 text-rose-700',
  aqua: 'bg-aqua-100 text-aqua-700',
  slate: 'bg-slate-100 text-slate-700',
};

export const inboxIcon = (name) => INBOX_ICONS[name] || Inbox;

/** Colored icon tile for an inbox. `icon` overrides the inbox's own icon (e.g. Support). */
export function InboxTile({ inbox, icon, size = 'md', className }) {
  const Icon = icon || inboxIcon(inbox?.icon);
  return (
    <span className={cn('flex shrink-0 items-center justify-center rounded-xl', size === 'sm' ? 'size-7 rounded-lg' : size === 'lg' ? 'size-12' : 'size-10', INBOX_COLORS[inbox?.color] || INBOX_COLORS.navy, className)}>
      <Icon className={size === 'sm' ? 'size-3.5' : size === 'lg' ? 'size-6' : 'size-5'} />
    </span>
  );
}
