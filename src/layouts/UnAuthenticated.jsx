import { useSelector } from 'react-redux';
import { Navigate, Outlet } from 'react-router-dom';
import { FullPageLoader } from '@/components/ui/Spinner';

/** Guard for guest-only pages (login). */
export default function UnAuthenticated() {
  const { user, initialized } = useSelector((s) => s.auth);
  if (!initialized) return <FullPageLoader />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
