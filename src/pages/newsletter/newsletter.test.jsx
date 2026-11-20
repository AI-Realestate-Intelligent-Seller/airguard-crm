import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { makeStore } from '@/test/fixtures';
import { ApiRequests } from '@/service/ApiRequests';
import NewsletterPage from './NewsletterPage';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/service/ApiRequests', () => ({
  ApiRequests: {
    getSubscribers: vi.fn(),
    getNewsletterStats: vi.fn(),
    exportSubscribers: vi.fn(),
    deleteSubscribers: vi.fn(),
    addSubscriber: vi.fn(),
    setSubscriberStatus: vi.fn(),
    deleteSubscriber: vi.fn(),
  },
}));

const OPTIONS = {
  subscriptionStatuses: [
    { value: 'subscribed', label: 'Subscribed', tone: 'success' },
    { value: 'unsubscribed', label: 'Unsubscribed', tone: 'neutral' },
  ],
  subscriptionSources: [{ value: 'website', label: 'Website sign-up' }],
};
const sub = (id, email) => ({ id, email, status: 'subscribed', source: 'website', subscribedAt: '2026-11-19T10:00:00Z' });

beforeEach(() => {
  Object.values(ApiRequests).forEach((fn) => fn.mockReset?.());
  vi.mocked(ApiRequests.getSubscribers).mockResolvedValue({
    data: { results: [sub('s-1', 'one@x.test'), sub('s-2', 'two@x.test'), sub('s-3', 'three@x.test')], page: 1, limit: 25, totalPages: 1, totalResults: 3 },
  });
  vi.mocked(ApiRequests.getNewsletterStats).mockResolvedValue({ data: { subscribed: 3, unsubscribed: 0, total: 3, newCount: 3, lostCount: 0, bySource: [], series: [] } });
  vi.mocked(ApiRequests.exportSubscribers).mockResolvedValue({ data: new Blob(['email']), headers: { 'content-disposition': 'attachment; filename="x.csv"' } });
  vi.mocked(ApiRequests.deleteSubscribers).mockResolvedValue({ data: { deleted: 2 } });
  global.URL.createObjectURL = vi.fn(() => 'blob:x');
  global.URL.revokeObjectURL = vi.fn();
});

describe('NewsletterPage multi-select', () => {
  test('export only the selected subscribers, or erase them together', async () => {
    const user = userEvent.setup();
    render(
      <Provider store={makeStore({ options: OPTIONS })}>
        <MemoryRouter initialEntries={['/newsletter']}>
          <NewsletterPage />
        </MemoryRouter>
      </Provider>
    );
    await user.click(await screen.findByRole('checkbox', { name: 'Select one@x.test' }));
    await user.click(screen.getByRole('checkbox', { name: 'Select three@x.test' }));
    const bar = screen.getByRole('region', { name: 'Selected rows' });
    expect(within(bar).getByText('2 subscribers selected')).toBeInTheDocument();

    await user.click(within(bar).getByRole('button', { name: /export csv/i }));
    expect(ApiRequests.exportSubscribers).toHaveBeenCalledWith({ ids: 's-1,s-3' });

    await user.click(within(bar).getByRole('button', { name: 'Erase' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Erase permanently' }));
    expect(ApiRequests.deleteSubscribers).toHaveBeenCalledWith(['s-1', 's-3']);
  });
});
