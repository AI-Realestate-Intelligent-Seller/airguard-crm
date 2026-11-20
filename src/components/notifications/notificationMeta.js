import { Bell, Boxes, CalendarDays, Inbox, LifeBuoy, Megaphone, ShoppingBag, TrendingUp, UserRound } from 'lucide-react';

/** Icon + tint per notification category (keys mirror backend notification.service CATEGORIES). */
export const categoryMeta = {
  inquiries: { icon: Inbox, tint: 'bg-sky-100 text-sky-800', label: 'Inquiries' },
  sales: { icon: TrendingUp, tint: 'bg-emerald-100 text-emerald-800', label: 'Sales pipeline' },
  leads: { icon: Megaphone, tint: 'bg-violet-100 text-violet-800', label: 'Leads' },
  demos: { icon: CalendarDays, tint: 'bg-amber-100 text-amber-800', label: 'Demo bookings' },
  orders: { icon: ShoppingBag, tint: 'bg-brand-100 text-brand-800', label: 'Orders' },
  support: { icon: LifeBuoy, tint: 'bg-rose-100 text-rose-800', label: 'Customer support' },
  account: { icon: UserRound, tint: 'bg-mist-200 text-navy-800', label: 'Your account' },
  products: { icon: Boxes, tint: 'bg-mist-200 text-navy-800', label: 'Products' },
};

export const metaFor = (n) => categoryMeta[n?.category] || { icon: Bell, tint: 'bg-mist-200 text-navy-800', label: 'Other' };
