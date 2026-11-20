import { describe, expect, test } from 'vitest';
import { dayLabel, initials, isOnline, isUserOnline, relativeTime } from './format';
import { generatePassword, passwordError, passwordStrength } from './password';
import { expandPermissions, permissionDiff, summarizePermissions } from './permissions';
import { hasPermission, can } from '@/hooks/usePermission';
import { pageWindow } from '@/components/ui/Pagination';
import { modules, actionLabels } from '@/test/fixtures';

describe('format', () => {
  const now = new Date('2026-11-11T12:00:00Z').getTime();
  test('relativeTime', () => {
    expect(relativeTime(null)).toBe('Never');
    expect(relativeTime(now - 10_000, now)).toBe('just now');
    expect(relativeTime(now - 5 * 60_000, now)).toMatch(/5 minutes ago/);
    expect(relativeTime(now - 3 * 86400_000, now)).toMatch(/3 days ago/);
  });
  test('dayLabel', () => {
    const today = new Date(2026, 10, 11, 15);
    expect(dayLabel(new Date(2026, 10, 11, 1), today)).toBe('Today');
    expect(dayLabel(new Date(2026, 10, 10, 23), today)).toBe('Yesterday');
  });
  test('initials + presence', () => {
    expect(initials({ firstName: 'sara', lastName: 'khan' })).toBe('SK');
    expect(initials({ email: 'zed@x.io' })).toBe('Z');
    expect(isOnline(new Date(now - 60_000), now)).toBe(true);
    expect(isOnline(new Date(now - 10 * 60_000), now)).toBe(false);
    expect(isUserOnline({ isActive: false, lastActiveAt: new Date(now - 60_000) }, now)).toBe(false);
    expect(isUserOnline({ isActive: true, lastActiveAt: new Date(now - 60_000) }, now)).toBe(true);
  });
});

describe('password', () => {
  test('generated passwords always satisfy backend rules', () => {
    for (let i = 0; i < 200; i += 1) {
      const p = generatePassword();
      expect(p).toHaveLength(14);
      expect(passwordError(p)).toBeNull();
    }
  });
  test('validation + strength', () => {
    expect(passwordError('short1')).toMatch(/8 characters/);
    expect(passwordError('lettersonly')).toMatch(/letter and one number/);
    expect(passwordStrength('abcdefg1').score).toBeLessThan(passwordStrength('Abcdefgh12!xyz').score);
    expect(passwordStrength('Abcdefgh12!xyz').label).toBe('Strong');
  });
});

describe('permissions', () => {
  test('hasPermission mirrors backend', () => {
    expect(hasPermission(['*'], 'users:delete')).toBe(true);
    expect(hasPermission(['sales:*'], 'sales:approve')).toBe(true);
    expect(hasPermission(['sales:*'], 'users:read')).toBe(false);
    expect(can({ permissions: ['users:read'] }, 'users:read')).toBe(true);
    expect(can(null, 'users:read')).toBe(false);
  });
  test('expand wildcards against the catalogue', () => {
    expect(expandPermissions(['sales:*'], modules)).toEqual(['sales:read', 'sales:create', 'sales:update', 'sales:delete', 'sales:approve']);
    expect(expandPermissions(['*'], modules)).toHaveLength(15);
  });
  test('summary + diff', () => {
    const s = summarizePermissions(['users:read', 'users:create', 'dashboard:read'], modules, actionLabels);
    expect(s.find((m) => m.module === 'users')).toMatchObject({ actions: ['View', 'Create'], full: false });
    expect(s.find((m) => m.module === 'dashboard').full).toBe(true);
    expect(permissionDiff(['sales:read', 'users:read'], ['sales:*'], modules)).toEqual({
      gained: ['sales:create', 'sales:update', 'sales:delete', 'sales:approve'],
      lost: ['users:read'],
    });
  });
});

test('pageWindow', () => {
  expect(pageWindow(1, 5)).toEqual([1, 2, 3, 4, 5]);
  expect(pageWindow(6, 20)).toEqual([1, '…', 5, 6, 7, '…', 20]);
  expect(pageWindow(1, 20)).toEqual([1, 2, '…', 20]);
});
