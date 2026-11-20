import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, LogOut, Menu, Search, UserRound, ShieldCheck } from 'lucide-react';
import NotificationBell from '@/components/notifications/NotificationBell';
import { logoutAsyncThunk } from '@/redux/pagesSlices/authSlice';
import { Avatar, Dropdown, DropdownItem, DropdownSeparator, IconButton, Kbd, Spinner } from '@/components/ui';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export default function Topbar({ onMenuClick, onSearchClick }) {
  const user = useSelector((s) => s.auth.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [signingOut, setSigningOut] = useState(false);
  const signingOutRef = useRef(false);

  const logout = async () => {
    // the menu closes on click, so block the screen and ignore repeat clicks while the request runs
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    setSigningOut(true);
    try {
      await dispatch(logoutAsyncThunk());
    } finally {
      navigate('/login', { replace: true });
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <IconButton icon={Menu} label="Open menu" onClick={onMenuClick} className="lg:hidden" />

      <button
        type="button"
        onClick={onSearchClick}
        className="flex h-9 w-full max-w-md cursor-pointer items-center gap-2.5 rounded-lg border border-line-strong bg-white/70 px-3 text-left text-[13px] text-subtle shadow-sm transition-colors hover:border-navy-300 hover:bg-white"
      >
        <Search className="size-4" />
        <span className="flex-1 truncate">Search records or jump to…</span>
        <span className="hidden items-center gap-0.5 sm:flex">
          <Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd>
          <Kbd>K</Kbd>
        </span>
      </button>

      <div className="ml-auto flex items-center gap-1.5">
        <NotificationBell />
        <Dropdown
          label="Account"
          width="w-64"
          trigger={
            <button type="button" className="flex cursor-pointer items-center gap-2.5 rounded-full py-1 pr-2 pl-1 transition-colors hover:bg-mist-300/60">
              <Avatar user={user} size="sm" />
              <span className="hidden text-left sm:block">
                <span className="block text-[13px] leading-tight font-semibold">{user?.firstName}</span>
                <span className="block text-[11.5px] leading-tight text-muted">{user?.role?.name}</span>
              </span>
              <ChevronDown className="hidden size-4 text-navy-400 sm:block" />
            </button>
          }
        >
          <div className="px-2.5 pt-1.5 pb-2">
            <p className="truncate text-[13px] font-semibold">{user?.fullName}</p>
            <p className="truncate text-xs text-muted">{user?.email}</p>
          </div>
          <DropdownSeparator />
          <DropdownItem icon={UserRound} onSelect={() => navigate('/profile')}>
            My profile
          </DropdownItem>
          <DropdownSeparator />
          <DropdownItem icon={ShieldCheck} onSelect={() => navigate('/profile/permissions')}>
            My permissions
          </DropdownItem>
          <DropdownItem icon={Bell} onSelect={() => navigate('/notifications')}>
            Notifications
          </DropdownItem>
          <DropdownItem icon={LogOut} danger onSelect={logout}>
            Sign out
          </DropdownItem>
        </Dropdown>
      </div>

      {signingOut &&
        createPortal(
          <div
            role="alertdialog"
            aria-modal="true"
            aria-busy="true"
            aria-label="Signing out"
            className="fixed inset-0 z-[100] flex animate-fade-in items-center justify-center bg-canvas/70 backdrop-blur-sm"
          >
            <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-5 py-3.5 text-[13px] font-medium text-navy-800 shadow-pop">
              <Spinner className="size-4 text-brand-500" label="Signing out" />
              Signing out…
            </div>
          </div>,
          document.body
        )}
    </header>
  );
}
