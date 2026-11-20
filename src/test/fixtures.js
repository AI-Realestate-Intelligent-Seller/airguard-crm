import { configureStore } from '@reduxjs/toolkit';
import rootReducer from '@/redux/rootReducer';

export const modules = [
  { key: 'dashboard', label: 'Dashboard', description: '', actions: ['read'] },
  { key: 'inquiries', label: 'Inquiries', description: '', actions: ['read', 'create', 'update', 'delete', 'assign'] },
  { key: 'sales', label: 'Sales', description: '', actions: ['read', 'create', 'update', 'delete', 'approve'] },
  { key: 'users', label: 'Users', description: '', actions: ['read', 'create', 'update', 'delete'] },
];
export const actionLabels = { read: 'View', create: 'Create', update: 'Edit', delete: 'Delete', assign: 'Assign', approve: 'Approve', manage: 'Manage' };

export const roles = [
  { id: 'r-super', name: 'Super Admin', slug: 'super-admin', color: 'coral', permissions: ['*'], isSystem: true, isLocked: true, userCount: 1 },
  { id: 'r-ops', name: 'Operations Manager', slug: 'operations-manager', color: 'navy', permissions: ['dashboard:read', 'users:read', 'users:create', 'users:update'], isSystem: true, userCount: 0 },
  { id: 'r-sales', name: 'Sales Executive', slug: 'sales-executive', color: 'sky', permissions: ['dashboard:read', 'sales:read', 'sales:create'], isSystem: true, userCount: 2 },
];

export const superAdmin = { id: 'u-1', firstName: 'Root', lastName: 'Admin', fullName: 'Root Admin', email: 'root@x.io', role: roles[0], roleId: 'r-super', permissions: ['*'], isActive: true };
export const opsUser = { id: 'u-2', firstName: 'Ops', lastName: 'Lead', fullName: 'Ops Lead', email: 'ops@x.io', role: roles[1], roleId: 'r-ops', permissions: roles[1].permissions, isActive: true };

export const makeStore = ({ user = superAdmin, options } = {}) =>
  configureStore({
    reducer: rootReducer,
    preloadedState: {
      auth: { user, initialized: true, loadings: {}, errors: {} },
      roles: { list: roles, loaded: true, loadings: {}, errors: {} },
      meta: { loaded: true, departments: ['Sales', 'Operations'], roleColors: ['coral', 'navy', 'sky'], permissions: { modules, actionLabels }, ...(options && { options }), loadings: {}, errors: {} },
    },
  });
