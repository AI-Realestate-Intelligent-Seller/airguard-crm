import { can, isSuperRole } from '@/hooks/usePermission';

/**
 * What the signed-in user (`me`) may do to `target` — mirrors the backend rules
 * (services/user.service.js) so the UI never offers an action the API will refuse.
 */
export const userAccess = (me, target) => {
  const self = me?.id === target?.id;
  const guarded = isSuperRole(target?.role) && !isSuperRole(me?.role); // only super admins touch super admins
  const canUpdate = can(me, 'users:update') && !guarded;
  return {
    self,
    guarded,
    edit: canUpdate,
    changeRole: canUpdate && !self,
    toggleStatus: canUpdate && !self,
    resetPassword: canUpdate,
    revokeSessions: canUpdate,
    delete: can(me, 'users:delete') && !guarded && !self,
  };
};

/** Roles `me` may hand out (only Super Admins can grant Super Admin). */
export const assignableRole = (me, role) => isSuperRole(me?.role) || !isSuperRole(role);
