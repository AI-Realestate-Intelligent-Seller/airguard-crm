import { useSelector } from 'react-redux';

/** Mirror of backend config/permissions.js hasPermission — for showing/hiding UI only. */
export const hasPermission = (granted = [], permission) => {
  if (!permission) return true;
  if (granted.includes('*') || granted.includes(permission)) return true;
  return granted.includes(`${permission.split(':')[0]}:*`);
};

export const can = (user, permission) => hasPermission(user?.permissions || [], permission);

export const isSuperRole = (role) => !!role?.permissions?.includes('*');

export const usePermission = (permission) => {
  const user = useSelector((s) => s.auth.user);
  return permission ? can(user, permission) : !!user;
};
