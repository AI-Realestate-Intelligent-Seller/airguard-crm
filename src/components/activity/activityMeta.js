import { Boxes, CheckCircle2, Megaphone, PackagePlus, RotateCcw, Send, ThumbsDown, TrendingUp, UserRoundCheck, FilePlus2, Ban, BellOff, BellRing, BookOpen, BookPlus, CalendarCheck2, CalendarClock, CalendarPlus, Globe, Inbox, KeyRound, LifeBuoy, LogIn, LogOut, MailPlus, MessageSquareReply, MonitorX, Pencil, Power, PowerOff, ShieldAlert, ShieldCheck, ShieldPlus, ShieldX, StickyNote, Trash2, Undo2, UserCheck, UserPlus, UserX, Users } from 'lucide-react';

/** Icon + tone per activity action (keys mirror backend config/activity.js). */
export const activityMeta = {
  'auth.login': { icon: LogIn, tone: 'navy', label: 'Signed in' },
  'auth.login_failed': { icon: ShieldAlert, tone: 'danger', label: 'Failed sign-in' },
  'auth.logout': { icon: LogOut, tone: 'mist', label: 'Signed out' },
  'auth.password_changed': { icon: KeyRound, tone: 'amber', label: 'Password changed' },
  'auth.password_reset': { icon: KeyRound, tone: 'amber', label: 'Password reset by email' },
  'auth.2fa_enabled': { icon: ShieldCheck, tone: 'emerald', label: 'Two-step on' },
  'auth.2fa_disabled': { icon: ShieldAlert, tone: 'amber', label: 'Two-step off' },
  'user.2fa_reset': { icon: ShieldAlert, tone: 'amber', label: 'Two-step reset' },
  'user.created': { icon: UserPlus, tone: 'emerald', label: 'User created' },
  'user.updated': { icon: Pencil, tone: 'mist', label: 'Profile updated' },
  'user.role_changed': { icon: ShieldCheck, tone: 'violet', label: 'Role changed' },
  'user.activated': { icon: Power, tone: 'emerald', label: 'Activated' },
  'user.deactivated': { icon: PowerOff, tone: 'danger', label: 'Deactivated' },
  'user.password_reset': { icon: KeyRound, tone: 'amber', label: 'Password reset' },
  'user.sessions_revoked': { icon: MonitorX, tone: 'amber', label: 'Sessions revoked' },
  'user.deleted': { icon: Trash2, tone: 'danger', label: 'User deleted' },
  'role.created': { icon: ShieldPlus, tone: 'emerald', label: 'Role created' },
  'role.updated': { icon: ShieldCheck, tone: 'navy', label: 'Role updated' },
  'role.deleted': { icon: ShieldX, tone: 'danger', label: 'Role deleted' },
  'contact.created': { icon: UserPlus, tone: 'emerald', label: 'Contact added' },
  'contact.updated': { icon: Pencil, tone: 'mist', label: 'Contact updated' },
  'booking.created': { icon: CalendarPlus, tone: 'emerald', label: 'Demo logged' },
  'booking.requested': { icon: Inbox, tone: 'accent', label: 'Demo requested' },
  'booking.updated': { icon: Pencil, tone: 'mist', label: 'Demo updated' },
  'booking.scheduled': { icon: CalendarClock, tone: 'navy', label: 'Demo scheduled' },
  'booking.assigned': { icon: UserCheck, tone: 'violet', label: 'Demo assigned' },
  'booking.completed': { icon: CalendarCheck2, tone: 'emerald', label: 'Demo completed' },
  'booking.no_show': { icon: UserX, tone: 'amber', label: 'No-show' },
  'booking.cancelled': { icon: Ban, tone: 'danger', label: 'Demo cancelled' },
  'booking.deleted': { icon: Trash2, tone: 'danger', label: 'Demo deleted' },
  'ticket.created': { icon: LifeBuoy, tone: 'emerald', label: 'Ticket opened' },
  'ticket.received': { icon: Inbox, tone: 'accent', label: 'Ticket received' },
  'ticket.updated': { icon: Pencil, tone: 'mist', label: 'Ticket updated' },
  'ticket.assigned': { icon: UserCheck, tone: 'violet', label: 'Ticket assigned' },
  'ticket.status_changed': { icon: ShieldCheck, tone: 'navy', label: 'Status changed' },
  'ticket.replied': { icon: MessageSquareReply, tone: 'navy', label: 'Reply' },
  'ticket.note_added': { icon: StickyNote, tone: 'amber', label: 'Internal note' },
  'ticket.deleted': { icon: Trash2, tone: 'danger', label: 'Ticket deleted' },
  'subscriber.added': { icon: MailPlus, tone: 'emerald', label: 'Subscriber added' },
  'subscriber.signed_up': { icon: BellRing, tone: 'emerald', label: 'Newsletter sign-up' },
  'subscriber.unsubscribed': { icon: BellOff, tone: 'danger', label: 'Unsubscribed' },
  'subscriber.resubscribed': { icon: BellRing, tone: 'navy', label: 'Resubscribed' },
  'subscriber.deleted': { icon: Trash2, tone: 'danger', label: 'Subscriber erased' },
  'book.created': { icon: BookPlus, tone: 'emerald', label: 'Book added' },
  'book.updated': { icon: BookOpen, tone: 'mist', label: 'Book updated' },
  'book.published': { icon: Globe, tone: 'emerald', label: 'Book published' },
  'book.unpublished': { icon: Undo2, tone: 'amber', label: 'Book unpublished' },
  'book.deleted': { icon: Trash2, tone: 'danger', label: 'Book deleted' },
  'inquiry.created': { icon: Inbox, tone: 'navy', label: 'Inquiry logged' },
  'inquiry.received': { icon: Inbox, tone: 'accent', label: 'Inquiry received' },
  'inquiry.updated': { icon: Pencil, tone: 'mist', label: 'Inquiry updated' },
  'inquiry.moved': { icon: Undo2, tone: 'mist', label: 'Inquiry moved' },
  'inquiry.assigned': { icon: UserCheck, tone: 'navy', label: 'Inquiry assigned' },
  'inquiry.status_changed': { icon: CalendarCheck2, tone: 'emerald', label: 'Inquiry status' },
  'inquiry.replied': { icon: MessageSquareReply, tone: 'navy', label: 'Inquiry reply' },
  'inquiry.note_added': { icon: StickyNote, tone: 'amber', label: 'Inquiry note' },
  'inquiry.deleted': { icon: Trash2, tone: 'danger', label: 'Inquiry deleted' },
  'inbox.created': { icon: Inbox, tone: 'emerald', label: 'Inbox created' },
  'inbox.updated': { icon: Pencil, tone: 'mist', label: 'Inbox settings' },
  'product.created': { icon: PackagePlus, tone: 'emerald', label: 'Product added' },
  'product.updated': { icon: Boxes, tone: 'mist', label: 'Product updated' },
  'product.published': { icon: Globe, tone: 'emerald', label: 'Product published' },
  'product.unpublished': { icon: Undo2, tone: 'amber', label: 'Product unpublished' },
  'product.deleted': { icon: Trash2, tone: 'danger', label: 'Product deleted' },
  'brand.updated': { icon: Pencil, tone: 'mist', label: 'Brand updated' },
  'deal.created': { icon: TrendingUp, tone: 'navy', label: 'Deal added' },
  'deal.received': { icon: Globe, tone: 'accent', label: 'Deal from the website' },
  'deal.updated': { icon: Pencil, tone: 'mist', label: 'Deal updated' },
  'deal.stage_changed': { icon: TrendingUp, tone: 'violet', label: 'Deal moved' },
  'deal.assigned': { icon: UserRoundCheck, tone: 'violet', label: 'Deal assigned' },
  'deal.won': { icon: CheckCircle2, tone: 'emerald', label: 'Deal won' },
  'deal.lost': { icon: ThumbsDown, tone: 'amber', label: 'Deal lost' },
  'deal.reopened': { icon: RotateCcw, tone: 'mist', label: 'Deal reopened' },
  'deal.deleted': { icon: Trash2, tone: 'danger', label: 'Deal deleted' },
  'proposal.sent': { icon: Send, tone: 'emerald', label: 'Proposal sent' },
  'proposal.scheduled': { icon: CalendarClock, tone: 'violet', label: 'Proposal scheduled' },
  'proposal.unscheduled': { icon: Undo2, tone: 'mist', label: 'Proposal unscheduled' },
  'proposal.failed': { icon: ShieldAlert, tone: 'danger', label: 'Proposal not sent' },
  'proposal.deleted': { icon: Trash2, tone: 'danger', label: 'Proposal deleted' },
  'lead.imported': { icon: Megaphone, tone: 'navy', label: 'Leads imported' },
  'lead.created': { icon: Megaphone, tone: 'navy', label: 'Lead added' },
  'lead.updated': { icon: Pencil, tone: 'mist', label: 'Lead updated' },
  'lead.status_changed': { icon: Megaphone, tone: 'violet', label: 'Lead status' },
  'lead.converted': { icon: Send, tone: 'emerald', label: 'Lead sent to sales' },
  'lead.deleted': { icon: Trash2, tone: 'danger', label: 'Lead deleted' },
  'article.created': { icon: FilePlus2, tone: 'navy', label: 'Article started' },
  'article.updated': { icon: Pencil, tone: 'mist', label: 'Article updated' },
  'article.published': { icon: Globe, tone: 'emerald', label: 'Article published' },
  'article.unpublished': { icon: Undo2, tone: 'amber', label: 'Article unpublished' },
  'article.deleted': { icon: Trash2, tone: 'danger', label: 'Article deleted' },
};

export const toneClasses = {
  navy: 'bg-navy-900 text-white',
  accent: 'bg-aqua-100 text-aqua-700',
  danger: 'bg-danger-100 text-danger-700',
  mist: 'bg-mist-200 text-navy-700',
  emerald: 'bg-emerald-100 text-emerald-700',
  violet: 'bg-violet-100 text-violet-700',
  amber: 'bg-amber-100 text-amber-700',
};

export const getActivityMeta = (action) => activityMeta[action] || { icon: Users, tone: 'mist', label: action };

/** Filter options for the activity log */
export const activityFilterOptions = [
  { value: '', label: 'All activity' },
  { value: 'auth.', label: 'Sign-ins & security' },
  { value: 'user.', label: 'User management' },
  { value: 'role.', label: 'Roles & permissions' },
  { value: 'booking.', label: 'Demo bookings' },
  { value: 'ticket.', label: 'Customer support' },
  { value: 'subscriber.', label: 'Newsletter' },
  { value: 'inquiry.', label: 'Inquiries' },
  { value: 'inbox.', label: 'Inquiry inboxes' },
  { value: 'deal.', label: 'Sales pipeline' },
  { value: 'proposal.', label: 'Proposals' },
  { value: 'lead.', label: 'Leads' },
  { value: 'article.', label: 'Articles' },
  { value: 'product.', label: 'Product catalog' },
  { value: 'book.', label: 'Bookstore' },
  { value: 'contact.', label: 'Customers' },
];

/** Where an activity entry's record lives in the CRM (null = no page). */
export const entityLink = (item) => {
  if (!item.entityId) return null;
  switch (item.entityType) {
    case 'user':
      return `/users/${item.entityId}`;
    case 'booking':
      return `/demos?booking=${item.entityId}`;
    case 'ticket':
      return `/support/${item.entityId}`;
    case 'product':
      return `/products/${item.entityId}`;
    case 'brand':
      return '/products?brands=1';
    case 'deal':
      return `/sales/${item.entityId}`;
    case 'lead':
      return `/leads?lead=${item.entityId}`;
    case 'book':
      return `/books?book=${item.entityId}`;
    case 'subscriber':
      return item.entityLabel ? `/newsletter?q=${encodeURIComponent(item.entityLabel)}` : null;
    default:
      return null;
  }
};
