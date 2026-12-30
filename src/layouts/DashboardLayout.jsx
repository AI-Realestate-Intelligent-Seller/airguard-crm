import { Suspense, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '@/components/layout/Sidebar';
import Topbar from '@/components/layout/Topbar';
import { useLiveNotifications } from '@/hooks/useLiveNotifications';
import CommandPalette from '@/components/layout/CommandPalette';
import KohdaPanel from '@/components/layout/KohdaPanel';
import { getMetaAsyncThunk } from '@/redux/pagesSlices/metaSlice';
import { getRolesAsyncThunk } from '@/redux/pagesSlices/roleSlice';
import { useHotkey } from '@/hooks/useHotkey';
import { cn } from '@/utils/cn';
import Skeleton from '@/components/ui/Skeleton';

function PageFallback() {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

const COLLAPSE_KEY = 'airguard-crm-sidebar-collapsed';
const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
};

export default function DashboardLayout() {
  const dispatch = useDispatch();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // lookups every page relies on (role badges, departments, permission catalogue)
  useEffect(() => {
    dispatch(getMetaAsyncThunk());
    dispatch(getRolesAsyncThunk());
  }, [dispatch]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    setMobileOpen(false);
  }, [location.pathname]);

  // live notifications while the CRM is open (badge, alerts, tab title)
  useLiveNotifications();

  useHotkey('mod+k', () => setPaletteOpen((o) => !o), { allowInInputs: true });

  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      } catch {
        /* storage unavailable */
      }
      return !c;
    });

  return (
    <div className="min-h-full">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Sidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
      <div className={cn('transition-[padding] duration-300 ease-out', collapsed ? 'lg:pl-[72px]' : 'lg:pl-64')}>
        <Topbar onMenuClick={() => setMobileOpen(true)} onSearchClick={() => setPaletteOpen(true)} />
        <main id="main" className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <KohdaPanel />
    </div>
  );
}
