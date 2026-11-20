import { describe, expect, test } from 'vitest';
import bookings, { clearCurrentBooking, getBookingAsyncThunk, getBookingsAsyncThunk, scheduleBookingAsyncThunk, deleteBookingAsyncThunk } from './pagesSlices/bookingSlice';
import support, { addTicketMessageAsyncThunk, getTicketsAsyncThunk } from './pagesSlices/supportSlice';
import books, { getBooksAsyncThunk, moveBook, setBookStatusAsyncThunk } from './pagesSlices/bookSlice';
import staff, { getStaffAsyncThunk } from './pagesSlices/staffSlice';

const page = (results) => ({ results, page: 1, limit: 10, totalPages: 1, totalResults: results.length });

describe('bookings slice', () => {
  test('a scheduled booking replaces the list row, the agenda entry and the open drawer', () => {
    const b = { id: 'b1', status: 'requested' };
    let s = bookings(undefined, getBookingsAsyncThunk.fulfilled(page([b, { id: 'b2' }]), 'r', {}));
    s = bookings({ ...s, agenda: [b] }, getBookingAsyncThunk.fulfilled(b, 'r', 'b1'));
    s = bookings(s, scheduleBookingAsyncThunk.fulfilled({ ...b, status: 'scheduled' }, 'r', {}));
    expect(s.list.results[0].status).toBe('scheduled');
    expect(s.agenda[0].status).toBe('scheduled');
    expect(s.current.status).toBe('scheduled');
    s = bookings(s, deleteBookingAsyncThunk.fulfilled('b1', 'r', 'b1'));
    expect(s.list.results.map((x) => x.id)).toEqual(['b2']);
    expect(s.current).toBeNull();
    expect(bookings(s, clearCurrentBooking()).activity).toEqual([]);
  });
});

describe('support slice', () => {
  test('a new message updates the ticket view and its queue row', () => {
    let s = support(undefined, getTicketsAsyncThunk.fulfilled(page([{ id: 't1', status: 'new' }]), 'r', {}));
    s = support(s, addTicketMessageAsyncThunk.fulfilled({ id: 't1', status: 'pending', messages: [{ id: 'm1' }] }, 'r', {}));
    expect(s.current.messages).toHaveLength(1);
    expect(s.list.results[0].status).toBe('pending');
  });
});

describe('books slice', () => {
  test('optimistic drag reorder and status updates', () => {
    let s = books(undefined, getBooksAsyncThunk.fulfilled({ ...page([{ id: 'a' }, { id: 'b' }, { id: 'c' }]), stats: { total: 3 } }, 'r', {}));
    expect(s.loaded).toBe(true);
    s = books(s, moveBook({ from: 0, to: 2 }));
    expect(s.list.map((b) => b.id)).toEqual(['b', 'c', 'a']);
    s = books(s, setBookStatusAsyncThunk.fulfilled({ id: 'c', status: 'published' }, 'r', {}));
    expect(s.list[1].status).toBe('published');
  });
});

describe('staff slice', () => {
  test('caches staff per permission', () => {
    let s = staff(undefined, getStaffAsyncThunk.pending('r', 'demos:read'));
    expect(s.pending['demos:read']).toBe(true);
    s = staff(s, getStaffAsyncThunk.fulfilled({ permission: 'demos:read', list: [{ id: 'u1' }] }, 'r', 'demos:read'));
    expect(s.byPermission['demos:read']).toHaveLength(1);
    expect(s.pending['demos:read']).toBeUndefined();
  });
});

describe('auth slice — two-step sign-in', async () => {
  const { default: auth, loginAsyncThunk, verifyLoginAsyncThunk } = await import('./pagesSlices/authSlice');
  test('a 2FA challenge does not sign the user in; verifying does', () => {
    let s = auth(undefined, loginAsyncThunk.fulfilled({ twoFactor: { challengeToken: 't', method: 'totp' } }, 'r', {}));
    expect(s.user).toBeNull();
    s = auth(s, verifyLoginAsyncThunk.fulfilled({ id: 'u1' }, 'r', {}));
    expect(s.user).toEqual({ id: 'u1' });
    expect(auth(undefined, loginAsyncThunk.fulfilled({ user: { id: 'u2' } }, 'r', {})).user).toEqual({ id: 'u2' });
  });
});
