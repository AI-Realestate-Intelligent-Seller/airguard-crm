import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { FullPageLoader } from '@/components/ui/Spinner';
import { can } from '@/hooks/usePermission';

/** Guard for logged-in pages. Optional `permission` restricts by role. */
export default function Authenticated({ permission }) {
  const { user, initialized } = useSelector((s) => s.auth);
  const location = useLocation();

  if (!initialized) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (permission && !can(user, permission)) return <Navigate to="/dashboard" replace />;

  return <Outlet />;
}
