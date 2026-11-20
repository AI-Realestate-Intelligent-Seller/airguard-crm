import { describe, expect, test } from 'vitest';
import { assignableRole, userAccess } from './userAccess';
import { opsUser, roles, superAdmin } from '@/test/fixtures';

const salesUser = { id: 'u-9', role: roles[2] };
const otherSuper = { id: 'u-8', role: roles[0] };

describe('userAccess (mirrors backend rules)', () => {
  test('super admin can do everything to others, but not change own role/status or delete self', () => {
    expect(userAccess(superAdmin, salesUser)).toMatchObject({ edit: true, changeRole: true, toggleStatus: true, delete: true });
    expect(userAccess(superAdmin, superAdmin)).toMatchObject({ self: true, edit: true, changeRole: false, toggleStatus: false, delete: false });
  });
  test('non-super cannot touch a super admin', () => {
    const a = userAccess(opsUser, otherSuper);
    expect(a.guarded).toBe(true);
    expect(Object.values({ ...a, self: false, guarded: false }).some(Boolean)).toBe(false);
  });
  test('ops manager lacks users:delete', () => {
    expect(userAccess(opsUser, salesUser)).toMatchObject({ edit: true, changeRole: true, delete: false });
  });
  test('only super admins may assign the super admin role', () => {
    expect(assignableRole(opsUser, roles[0])).toBe(false);
    expect(assignableRole(opsUser, roles[2])).toBe(true);
    expect(assignableRole(superAdmin, roles[0])).toBe(true);
  });
});
