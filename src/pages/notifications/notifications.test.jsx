import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { makeStore } from '@/test/fixtures';
import { ApiRequests } from '@/service/ApiRequests';
import { readEventStream } from '@/utils/eventStream';
import { useLiveNotifications } from '@/hooks/useLiveNotifications';
import NotificationBell from '@/components/notifications/NotificationBell';
import NotificationsPage from './NotificationsPage';

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
vi.mock('@/service/ApiRequests', () => ({
  ApiRequests: {
    getNotifications: vi.fn(),
    getUnreadCount: vi.fn(),
    markNotificationsRead: vi.fn(),
    deleteNotifications: vi.fn(),
    getNotificationPrefs: vi.fn(),
    updateNotificationPrefs: vi.fn(),
  },
}));

const enc = new TextEncoder();
/** A fetch Response whose body yields `chunks`, then stays open until `close()` (or ends at once with end=true). */
const streamResponse = (chunks, { end = false } = {}) => {
  let controller;
  const body = new ReadableStream({
    start(c) {
      controller = c;
      chunks.forEach((x) => c.enqueue(enc.encode(x)));
      if (end) c.close();
    },
  });
  return { response: { ok: true, status: 200, body }, push: (x) => controller.enqueue(enc.encode(x)), close: () => controller.close() };
};

const N = (over = {}) => ({ id: 'n-1', type: 'deal.assigned', category: 'sales', title: 'Deal DEAL-0007 assigned to you', body: 'Smile Dental · $5,000', link: '/sales/d-7', actorName: 'Mia Manager', read: false, readAt: null, createdAt: new Date().toISOString(), ...over });
const PREFS = { muted: [], toasts: true, sound: false, desktop: false, categories: [{ value: 'sales', label: 'Sales pipeline' }, { value: 'demos', label: 'Demo bookings' }] };

beforeEach(() => {
  Object.values(ApiRequests).forEach((fn) => fn.mockReset?.());
  vi.mocked(toast).mockClear();
  ApiRequests.getNotifications.mockResolvedValue({ data: { results: [], page: 1, limit: 10, totalPages: 0, totalResults: 0, unreadCount: 0 } });
  ApiRequests.getNotificationPrefs.mockResolvedValue({ data: PREFS });
  ApiRequests.markNotificationsRead.mockResolvedValue({ data: { changed: 1, unreadCount: 0 } });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('event stream reader', () => {
  test('parses events split across chunks and stops at the end', async () => {
    const { response } = streamResponse(['retry: 3000\n\nevent: hello\ndata: {"unreadCount"', ':2}\n\n: ping\n\nevent: notification\ndata: {"id":"n-1"}\n\n'], { end: true });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
    const events = [];
    await readEventStream('/notifications/stream', { token: 't', onEvent: (e, d) => events.push([e, d]) });
    expect(events).toEqual([
      ['hello', { unreadCount: 2 }],
      ['notification', { id: 'n-1' }],
    ]);
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer t');
  });

  test('204 means live updates are switched off', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 204, body: null }));
    await expect(readEventStream('/x', { onEvent: () => {} })).rejects.toMatchObject({ status: 204 });
  });
});

function Live() {
  useLiveNotifications();
  const location = useLocation();
  window.__lastPath = `${location.pathname}${location.search}`;
  return <NotificationBell />;
}

describe('live notifications', () => {
  test('a new notification bumps the badge, alerts, and shows in the bell; open marks it read', async () => {
    const user = userEvent.setup();
    const s = streamResponse(['event: hello\ndata: {"unreadCount":0}\n\n']);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(s.response));
    render(
      <Provider store={makeStore()}>
        <MemoryRouter>
          <Live />
        </MemoryRouter>
      </Provider>
    );
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();

    await act(async () => {
      s.push(`event: notification\ndata: ${JSON.stringify(N())}\n\n`);
    });
    expect(await screen.findByRole('button', { name: 'Notifications, 1 unread' })).toBeInTheDocument();
    expect(document.title).toMatch(/^\(1\)/);
    expect(toast).toHaveBeenCalledWith('Deal DEAL-0007 assigned to you', expect.objectContaining({ description: 'Smile Dental · $5,000' }));

    await user.click(screen.getByRole('button', { name: 'Notifications, 1 unread' }));
    const panel = await screen.findByRole('dialog', { name: 'Notifications' });
    await user.click(within(panel).getByRole('button', { name: 'Unread: Deal DEAL-0007 assigned to you' }));
    expect(ApiRequests.markNotificationsRead).toHaveBeenCalledWith({ ids: ['n-1'] });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument());

    // the gear in the panel goes to the notifications page (settings open from there, not on arrival)
    await user.click(screen.getByRole('button', { name: /notifications/i }));
    await user.click(await screen.findByRole('button', { name: 'Open the notifications page' }));
    expect(screen.queryByRole('dialog', { name: 'Notifications' })).not.toBeInTheDocument();
    expect(window.__lastPath).toBe('/notifications');

    // the same person read others on another tab: the count follows
    await act(async () => {
      s.push('event: count\ndata: {"unreadCount":4}\n\n');
    });
    expect(await screen.findByRole('button', { name: 'Notifications, 4 unread' })).toBeInTheDocument();
  });
});

describe('NotificationsPage', () => {
  test('grouped by day; mark unread; mute a topic in settings', async () => {
    const user = userEvent.setup();
    ApiRequests.getNotifications.mockResolvedValue({
      data: { results: [N({ read: true, readAt: new Date().toISOString() }), N({ id: 'n-2', title: 'New demo request DEM-0003', category: 'demos', type: 'demo.requested' })], page: 1, limit: 25, totalPages: 1, totalResults: 2, unreadCount: 1 },
    });
    ApiRequests.updateNotificationPrefs.mockImplementation(async (body) => ({ data: { ...PREFS, ...body } }));
    render(
      <Provider store={makeStore()}>
        <MemoryRouter initialEntries={['/notifications']}>
          <NotificationsPage />
        </MemoryRouter>
      </Provider>
    );
    const today = await screen.findByRole('region', { name: 'Today' });
    expect(within(today).getAllByRole('listitem')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Mark "Deal DEAL-0007 assigned to you" unread' }));
    expect(ApiRequests.markNotificationsRead).toHaveBeenCalledWith({ ids: ['n-1'], read: false });

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const drawer = await screen.findByRole('dialog');
    await user.click(await within(drawer).findByRole('switch', { name: 'Notify me about Demo bookings' }));
    expect(ApiRequests.updateNotificationPrefs).toHaveBeenCalledWith({ muted: ['demos'] });
  });
});
