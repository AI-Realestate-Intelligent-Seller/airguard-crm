import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { makeStore, opsUser, superAdmin } from '@/test/fixtures';
import { ApiRequests } from '@/service/ApiRequests';
import { navigation } from '@/config/navigation';
import { can } from '@/hooks/usePermission';
import AdminDashboardPage from './AdminDashboardPage';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/service/ApiRequests', () => ({ ApiRequests: { getAdminOverview: vi.fn(), getActivity: vi.fn() } }));

const day = (i) => new Date(Date.UTC(2026, 9, 21 + i)).toISOString().slice(0, 10);
const OVERVIEW = {
  range: { days: 30, unit: 'day', currency: 'USD', timezone: 'America/Chicago' },
  kpis: {
    revenue: { current: 4100, previous: 1050, change: 290.5 },
    orders: { current: 2, previous: 1, change: 100 },
    averageOrder: { current: 2050, previous: 1050, change: 95.2 },
    wonValue: { current: 9000, previous: 0, change: null },
    newDeals: { current: 2, previous: 0, change: null },
    newLeads: { current: 3, previous: 4, change: -25 },
    inquiries: { current: 5, previous: 5, change: 0 },
  },
  series: Array.from({ length: 30 }, (_, i) => ({ date: day(i), revenue: i === 29 ? 4100 : 0, orders: i === 29 ? 2 : 0, leads: i % 10 === 0 ? 1 : 0, inquiries: 0, won: 0, wonValue: 0 })),
  sales: {
    websiteOrders: 1,
    balanceDue: 250,
    toShip: 2,
    byBrand: [
      { brand: 'airguard', revenue: 4000, units: 1 },
      { brand: 'arcane-herb', revenue: 100, units: 4 },
    ],
    topProducts: [{ name: 'AirGuard XP', brand: 'airguard', units: 1, revenue: 4000, orders: 1 }],
    openOrdersByStatus: { confirmed: 2 },
  },
  pipeline: {
    open: 1,
    openValue: 1200,
    overdue: 1,
    won: 1,
    wonOnline: 0,
    lost: 0,
    winRate: 100,
    byStage: [{ stage: 'negotiation', count: 1, value: 1200, probability: 80 }],
    team: [{ id: 'u-5', firstName: 'Sara', lastName: 'Rep', email: 'sara@x.io', won: 1, wonValue: 9000, open: 1, openValue: 1200, overdue: 1 }],
  },
  leads: { open: 3, converted: 1, byStatus: { new: 2, qualified: 1 }, bySource: [{ source: 'event', count: 3 }] },
  inquiries: { open: 4, unassigned: 1, medianFirstResponseMinutes: 42, byInbox: [{ key: 'general', name: 'General', created: 5, open: 4 }] },
  people: { active: 6, inactive: 1, activeToday: 3, activeInPeriod: 5, joined: 1, byRole: [{ name: 'Super Admin', color: 'coral', count: 1 }] },
  workspace: { upcomingDemos: 2, demoRequests: 1, openTickets: 3, subscribers: 120, newSubscribers: 12, publishedProducts: 47, proposalsSent: 2, proposalsScheduled: 1, failedSignIns: 0 },
};
const OPTIONS = {
  brands: [
    { value: 'airguard', label: 'AirGuard' },
    { value: 'arcane-herb', label: 'Arcane Herb' },
  ],
  dealStages: [{ value: 'negotiation', label: 'Negotiation' }],
  leadStatuses: [
    { value: 'new', label: 'New' },
    { value: 'qualified', label: 'Qualified' },
  ],
  leadSources: [{ value: 'event', label: 'Event / trade show' }],
  orderStatuses: [{ value: 'confirmed', label: 'Confirmed' }],
};

beforeEach(() => {
  vi.mocked(ApiRequests.getAdminOverview).mockReset().mockResolvedValue({ data: OVERVIEW });
  vi.mocked(ApiRequests.getActivity).mockReset().mockResolvedValue({ data: { results: [], page: 1, limit: 10, totalPages: 0, totalResults: 0 } });
});

describe('Admin dashboard', () => {
  test('only the Super Admin sees it in the menu', () => {
    const item = navigation.flatMap((s) => s.items).find((i) => i.to === '/admin');
    expect(navigation.find((s) => s.section === 'Administration').items[0]).toBe(item);
    expect(can(superAdmin, item.permission)).toBe(true);
    expect(can(opsUser, item.permission)).toBe(false);
    expect(can({ permissions: ['users:*', 'roles:*', 'sales:*', 'activity:read'] }, item.permission)).toBe(false);
  });

  test('headline numbers with the change, charts with a table view, and a period switch', async () => {
    const user = userEvent.setup();
    render(
      <Provider store={makeStore({ options: OPTIONS })}>
        <MemoryRouter initialEntries={['/admin']}>
          <AdminDashboardPage />
        </MemoryRouter>
      </Provider>
    );
    const revenue = await screen.findByLabelText('Revenue', { selector: 'div' });
    expect(within(revenue).getByText('$4,100')).toBeInTheDocument();
    expect(within(revenue).getByText('290.5%')).toBeInTheDocument();
    expect(within(screen.getByLabelText('New leads', { selector: 'div' })).getByText('25%')).toBeInTheDocument();
    expect(within(screen.getByLabelText('Deals won', { selector: 'div' })).getByText('New')).toBeInTheDocument();

    expect(within(screen.getByRole('list', { name: 'Revenue by brand' })).getByText('AirGuard')).toBeInTheDocument();
    expect(screen.getByText('AirGuard XP')).toBeInTheDocument();
    expect(screen.getByText('Sara Rep')).toBeInTheDocument();
    expect(screen.getByText('42 min')).toBeInTheDocument();

    // every chart can be read as a table
    await user.click(screen.getAllByRole('button', { name: 'Show as a table' })[0]);
    expect(screen.getByRole('columnheader', { name: 'Day' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Show the chart' })).toHaveLength(1);

    await user.click(screen.getByRole('radio', { name: '90 days' }));
    expect(ApiRequests.getAdminOverview).toHaveBeenLastCalledWith(90);
  });
});
