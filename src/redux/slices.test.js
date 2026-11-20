import { describe, expect, test } from 'vitest';
import users, { changeUserRoleAsyncThunk, deleteUserAsyncThunk, getUsersAsyncThunk, setUserStatusAsyncThunk } from './pagesSlices/userSlice';

const u1 = { id: '1', fullName: 'A', isActive: true, role: { name: 'X' } };
const u2 = { id: '2', fullName: 'B', isActive: true };
const loaded = () => users(undefined, getUsersAsyncThunk.fulfilled({ results: [u1, u2], page: 1, limit: 10, totalPages: 1, totalResults: 2 }, 'r', {}));

describe('users slice', () => {
  test('tracks loading per thunk', () => {
    let s = users(undefined, getUsersAsyncThunk.pending('r', {}));
    expect(s.loadings.getUsers).toBe(true);
    s = users(s, getUsersAsyncThunk.rejected(null, 'r', {}, { message: 'boom' }));
    expect(s).toMatchObject({ loadings: { getUsers: false }, errors: { getUsers: 'boom' } });
  });

  test('role change syncs list and current user', () => {
    let s = { ...loaded(), current: { ...u1, activeSessions: 3 } };
    s = users(s, changeUserRoleAsyncThunk.fulfilled({ ...u1, role: { name: 'Y' } }, 'r', {}));
    expect(s.list.results[0].role.name).toBe('Y');
    expect(s.current).toMatchObject({ role: { name: 'Y' }, activeSessions: 3 });
  });

  test('deactivation zeroes sessions on the details page', () => {
    let s = { ...loaded(), current: { ...u1, activeSessions: 2 } };
    s = users(s, setUserStatusAsyncThunk.fulfilled({ ...u1, isActive: false }, 'r', {}));
    expect(s.current).toMatchObject({ isActive: false, activeSessions: 0 });
    expect(s.list.results[0].isActive).toBe(false);
  });

  test('delete removes from list and decrements total', () => {
    const s = users(loaded(), deleteUserAsyncThunk.fulfilled('1', 'r', '1'));
    expect(s.list.results.map((u) => u.id)).toEqual(['2']);
    expect(s.list.totalResults).toBe(1);
  });
});
