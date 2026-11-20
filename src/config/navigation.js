import { Gauge, BookOpen, Boxes, Inbox, Megaphone, ShoppingBag, Newspaper, CalendarDays, History, LayoutDashboard, LifeBuoy, Mails, ShieldCheck, TrendingUp, Users } from 'lucide-react';

/**
 * Sidebar + command palette entries. `permission` hides items for roles without it.
 * Add new CRM modules here (and their route in App.jsx).
 */
export const navigation = [
  {
    section: 'Workspace',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
      // expands into Overview, one entry per inbox and Support tickets (see Sidebar → InquiriesGroup)
      { label: 'Inquiries', to: '/inquiries', icon: Inbox, permission: 'inquiries:read', submenu: 'inquiries' },
      { label: 'Demo bookings', to: '/demos', icon: CalendarDays, permission: 'demos:read' },
      { label: 'Orders', to: '/orders', icon: ShoppingBag, permission: 'orders:read' },
      // listed inside the Inquiries group for people who can see it
      { label: 'Customer support', to: '/support', icon: LifeBuoy, permission: 'support:read', hiddenWhen: 'inquiries:read' },
      { label: 'Sales', to: '/sales', icon: TrendingUp, permission: 'sales:read' },
      { label: 'Products', to: '/products', icon: Boxes, permission: 'products:read' },
    ],
  },
  {
    section: 'Marketing',
    items: [
      { label: 'Leads', to: '/leads', icon: Megaphone, permission: 'leads:read' },
      { label: 'Newsletter', to: '/newsletter', icon: Mails, permission: 'newsletter:read' },
      { label: 'Articles', to: '/articles', icon: Newspaper, permission: 'articles:read' },
      { label: 'Bookstore', to: '/books', icon: BookOpen, permission: 'books:read' },
    ],
  },
  {
    section: 'Administration',
    items: [
      // permission '*' = only the Super Admin role (custom roles can't hold it)
      { label: 'Admin dashboard', to: '/admin', icon: Gauge, permission: '*' },
      { label: 'Users', to: '/users', icon: Users, permission: 'users:read' },
      { label: 'Roles & permissions', to: '/roles', icon: ShieldCheck, permission: 'roles:read' },
      { label: 'Activity log', to: '/activity', icon: History, permission: 'activity:read' },
    ],
  },
];
