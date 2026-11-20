import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ChevronDown, ChevronsLeft, LayoutGrid, LifeBuoy, X } from 'lucide-react';
import { navigation } from '@/config/navigation';
import { can } from '@/hooks/usePermission';
import { cn } from '@/utils/cn';
import Tooltip from '@/components/ui/Tooltip';
import Avatar from '@/components/ui/Avatar';
import Logo from './Logo';
import { getInboxesAsyncThunk } from '@/redux/pagesSlices/inquirySlice';
import { inboxIcon } from '@/pages/inquiries/components/inboxLook';

function NavItem({ item, collapsed, onNavigate }) {
  const { label, to, icon: Icon, soon } = item;
  const link = (
    <NavLink
      to={to}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group relative flex h-9 items-center gap-3 rounded-lg px-2.5 text-[13.5px] font-medium transition-colors',
          collapsed && 'justify-center px-0',
          isActive ? 'bg-white/[0.09] text-white' : 'text-navy-200 hover:bg-white/[0.05] hover:text-white'
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-full bg-aqua-500" />}
          <Icon className={cn('size-[18px] shrink-0', isActive ? 'text-aqua-400' : 'text-navy-300 group-hover:text-white')} />
          {!collapsed && <span className="flex-1 truncate">{label}</span>}
          {!collapsed && soon && <span className="rounded bg-white/10 px-1.5 py-px text-[10px] font-semibold tracking-wide text-navy-200 uppercase">Soon</span>}
        </>
      )}
    </NavLink>
  );
  return collapsed ? (
    <Tooltip content={label} placement="right">
      {link}
    </Tooltip>
  ) : (
    link
  );
}

function SubLink({ to, end, icon: Icon, label, count, highlight, onNavigate }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group flex h-8 items-center gap-2.5 rounded-md pr-2 pl-2.5 text-[13px] transition-colors',
          isActive ? 'bg-white/[0.09] font-medium text-white' : 'text-navy-200 hover:bg-white/[0.05] hover:text-white'
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={cn('size-4 shrink-0', isActive ? 'text-aqua-400' : 'text-navy-400 group-hover:text-white')} />
          <span className="flex-1 truncate">{label}</span>
          {count > 0 && (
            <span className={cn('min-w-5 rounded-full px-1.5 py-px text-center text-[10.5px] font-semibold tabular', highlight ? 'bg-aqua-500 text-navy-950' : 'bg-white/10 text-navy-100')}>
              {count > 99 ? '99+' : count}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

/**
 * Inquiries → Overview, one entry per inbox (open count; highlighted when something is
 * unassigned or a follow-up is due) and Support tickets. Collapsed by default; inbox counts
 * refresh every minute.
 */
function InquiriesGroup({ item, collapsed, onNavigate }) {
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const user = useSelector((s) => s.auth.user);
  const inboxes = useSelector((s) => s.inquiries.inboxes);
  const inside = pathname.startsWith('/inquiries') || pathname.startsWith('/support');
  // collapsed until the user opens it (the header shows the open total meanwhile)
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    dispatch(getInboxesAsyncThunk());
    const t = setInterval(() => dispatch(getInboxesAsyncThunk()), 60000);
    return () => clearInterval(t);
  }, [dispatch]);

  const toggle = () => setExpanded((open) => !open);

  if (collapsed) return <NavItem item={item} collapsed onNavigate={onNavigate} />;

  const Icon = item.icon;
  const totalOpen = inboxes.reduce((sum, b) => sum + (b.counts?.open || 0), 0);
  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={expanded}
        className={cn(
          'group relative flex h-9 w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 text-[13.5px] font-medium transition-colors',
          inside ? 'text-white' : 'text-navy-200 hover:bg-white/[0.05] hover:text-white'
        )}
      >
        <Icon className={cn('size-[18px] shrink-0', inside ? 'text-aqua-400' : 'text-navy-300 group-hover:text-white')} />
        <span className="flex-1 truncate text-left">{item.label}</span>
        {!expanded && totalOpen > 0 && <span className="rounded-full bg-white/10 px-1.5 py-px text-[10.5px] font-semibold text-navy-100 tabular">{totalOpen}</span>}
        <ChevronDown className={cn('size-4 shrink-0 text-navy-400 transition-transform duration-200', !expanded && '-rotate-90')} />
      </button>
      {expanded && (
        <div className="mt-0.5 ml-[18px] space-y-0.5 border-l border-white/10 pl-2" role="group" aria-label={item.label}>
          <SubLink to="/inquiries" end icon={LayoutGrid} label="Overview" onNavigate={onNavigate} />
          {inboxes.map((b) => (
            <SubLink
              key={b.id}
              to={`/inquiries/${b.key}`}
              icon={inboxIcon(b.icon)}
              label={b.name}
              count={b.counts?.open}
              highlight={(b.counts?.unassigned || 0) + (b.counts?.followUpDue || 0) > 0}
              onNavigate={onNavigate}
            />
          ))}
          {can(user, 'support:read') && <SubLink to="/support" icon={LifeBuoy} label="Support tickets" onNavigate={onNavigate} />}
        </div>
      )}
    </div>
  );
}

export default function Sidebar({ mobileOpen, onMobileClose, collapsed, onToggleCollapsed }) {
  const user = useSelector((s) => s.auth.user);
  const sections = navigation
    .map((s) => ({ ...s, items: s.items.filter((i) => can(user, i.permission) && !(i.hiddenWhen && can(user, i.hiddenWhen))) }))
    .filter((s) => s.items.length);

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-30 animate-fade-in bg-navy-950/50 lg:hidden" onClick={onMobileClose} />}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex flex-col bg-navy-900 text-white transition-[width,transform] duration-300 ease-out',
          'w-64 lg:translate-x-0',
          collapsed ? 'lg:w-[72px]' : 'lg:w-64',
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className={cn('flex h-16 shrink-0 items-center justify-between px-4', collapsed && 'lg:justify-center lg:px-0')}>
          <Logo collapsed={collapsed} />
          <button className="rounded-md p-1.5 text-navy-200 hover:bg-white/10 lg:hidden" onClick={onMobileClose} aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Main">
          {sections.map((section) => (
            <div key={section.section}>
              {!collapsed ? (
                <p className="mb-2 px-2.5 text-[10.5px] font-semibold tracking-[0.12em] text-navy-400 uppercase">{section.section}</p>
              ) : (
                <div className="mx-auto mb-2 h-px w-6 bg-white/10" />
              )}
              <div className="space-y-0.5">
                {section.items.map((item) =>
                  item.submenu === 'inquiries' ? (
                    <InquiriesGroup key={item.to} item={item} collapsed={collapsed} onNavigate={onMobileClose} />
                  ) : (
                    <NavItem key={item.to} item={item} collapsed={collapsed} onNavigate={onMobileClose} />
                  )
                )}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-1 border-t border-white/10 p-3">
          <NavLink
            to="/profile"
            onClick={onMobileClose}
            className={cn('flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-white/[0.06]', collapsed && 'lg:justify-center')}
          >
            <Avatar user={user} size="sm" />
            {!collapsed && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{user?.fullName}</span>
                <span className="block truncate text-xs text-navy-300">{user?.role?.name}</span>
              </span>
            )}
          </NavLink>
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="hidden h-8 w-full cursor-pointer items-center justify-center gap-2 rounded-lg text-xs font-medium text-navy-300 transition-colors hover:bg-white/[0.06] hover:text-white lg:flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <ChevronsLeft className={cn('size-4 transition-transform duration-300', collapsed && 'rotate-180')} />
            {!collapsed && 'Collapse'}
          </button>
        </div>
      </aside>
    </>
  );
}
