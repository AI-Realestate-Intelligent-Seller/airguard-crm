import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { makeStore, opsUser, roles } from '@/test/fixtures';
import { ApiRequests } from '@/service/ApiRequests';
import Sidebar from '@/components/layout/Sidebar';
import inquiries, { getInboxesAsyncThunk, setInquiryStatusAsyncThunk } from '@/redux/pagesSlices/inquirySlice';
import { morningIn } from './components/FollowUp';
import NewInquiryDrawer from './components/NewInquiryDrawer';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));
vi.mock('@/service/ApiRequests', () => ({
  ApiRequests: { getInboxes: vi.fn(), createInquiry: vi.fn(), getStaff: vi.fn(), getContacts: vi.fn() },
}));

const inbox = (key, name, counts = {}, extra = {}) => ({
  id: `id-${key}`,
  key,
  name,
  icon: 'inbox',
  color: 'navy',
  autoAssign: true,
  isPublic: true,
  members: [],
  counts: { open: 0, new: 0, unassigned: 0, mine: 0, followUpDue: 0, urgent: 0, ...counts },
  ...extra,
});
const INBOXES = [inbox('product', 'Product & sales', { open: 4, unassigned: 1 }, { members: [{ id: 'u-9', firstName: 'Sara' }] }), inbox('orders', 'Orders & deliveries', { open: 0 })];

beforeEach(() => {
  try {
    localStorage.clear();
  } catch {
    /* ignore */
  }
  vi.mocked(ApiRequests.getInboxes).mockResolvedValue({ data: { inboxes: INBOXES, inboundEmail: { inbox: 'email', imap: { configured: false } } } });
  vi.mocked(ApiRequests.getStaff).mockResolvedValue({ data: [] });
  vi.mocked(ApiRequests.getContacts).mockResolvedValue({ data: { results: [] } });
  vi.mocked(ApiRequests.createInquiry).mockReset();
});

describe('Inquiries sidebar group', () => {
  const renderSidebar = (store, path = '/dashboard') =>
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[path]}>
          <Sidebar />
        </MemoryRouter>
      </Provider>
    );

  test('lists every inbox with its open count, plus Support tickets; Support leaves the top level', async () => {
    const user = userEvent.setup();
    renderSidebar(makeStore(), '/inquiries/product');
    // collapsed by default, even inside an inbox; the header shows the open total
    expect(screen.queryByRole('group', { name: 'Inquiries' })).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /inquiries/i })).toHaveTextContent('4');
    await user.click(screen.getByRole('button', { name: /inquiries/i }));
    const group = screen.getByRole('group', { name: 'Inquiries' });
    expect(within(group).getByRole('link', { name: /overview/i })).toHaveAttribute('href', '/inquiries');
    expect(await within(group).findByRole('link', { name: /product & sales\s*4/i })).toHaveAttribute('href', '/inquiries/product');
    expect(within(group).getByRole('link', { name: /orders & deliveries/i })).toHaveAttribute('href', '/inquiries/orders');
    expect(within(group).getByRole('link', { name: /support tickets/i })).toHaveAttribute('href', '/support');
    expect(screen.queryByRole('link', { name: /^customer support$/i })).not.toBeInTheDocument();

    // collapse shows the total instead
    await user.click(screen.getByRole('button', { name: /inquiries/i }));
    expect(screen.queryByRole('group', { name: 'Inquiries' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /inquiries/i })).toHaveTextContent('4');
  });

  test('people with support but no inquiry access keep Support at the top level', () => {
    const supportOnly = { ...opsUser, permissions: ['dashboard:read', 'support:read'], role: { ...roles[1], permissions: ['dashboard:read', 'support:read'] } };
    renderSidebar(makeStore({ user: supportOnly }));
    expect(screen.queryByRole('button', { name: /inquiries/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /customer support/i })).toHaveAttribute('href', '/support');
  });
});

describe('follow-up presets', () => {
  test('9:00 in the morning, skipping weekends', () => {
    const thursday = new Date(2026, 10, 12, 15, 30); // Thu 12 Nov 2026
    expect(morningIn(1, thursday)).toEqual(new Date(2026, 10, 13, 9, 0)); // Friday
    expect(morningIn(2, thursday)).toEqual(new Date(2026, 10, 16, 9, 0)); // Saturday → Monday
    expect(morningIn(3, thursday)).toEqual(new Date(2026, 10, 16, 9, 0)); // Sunday → Monday
  });
});

describe('inquirySlice', () => {
  test('inboxes feed the sidebar; a status change updates the open record and its list row', () => {
    let s = inquiries(undefined, getInboxesAsyncThunk.fulfilled({ inboxes: INBOXES, inboundEmail: null }, 'r'));
    expect(s.inboxes).toHaveLength(2);
    s = { ...s, list: { ...s.list, results: [{ id: 'q1', status: 'open' }] } };
    s = inquiries(s, setInquiryStatusAsyncThunk.fulfilled({ id: 'q1', status: 'resolved', messages: [], otherInquiries: [] }, 'r', { id: 'q1', status: 'resolved' }));
    expect(s.current.status).toBe('resolved');
    expect(s.list.results[0]).toEqual({ id: 'q1', status: 'resolved' });
  });
});

describe('NewInquiryDrawer', () => {
  test('validates, then creates in the chosen inbox with round-robin assignment by default', async () => {
    const user = userEvent.setup();
    const store = makeStore();
    await store.dispatch(getInboxesAsyncThunk());
    vi.mocked(ApiRequests.createInquiry).mockImplementation(async (body) => ({ data: { id: 'q-new', reference: 'INQ-0001', inbox: { key: body.inbox }, ...body } }));
    const onCreated = vi.fn();
    render(
      <Provider store={store}>
        <MemoryRouter>
          <NewInquiryDrawer open defaultInbox="orders" onClose={() => {}} onCreated={onCreated} />
        </MemoryRouter>
      </Provider>
    );

    await user.click(screen.getByRole('button', { name: /create inquiry/i }));
    expect(screen.getByText('Add a short subject')).toBeInTheDocument();
    expect(ApiRequests.createInquiry).not.toHaveBeenCalled();

    // no existing customer → add a new one from the search box
    await user.type(screen.getByPlaceholderText(/search by name, email, phone/i), 'Bilal Khan');
    await user.click(await screen.findByRole('option', { name: /add “bilal khan” as a new customer/i }));
    expect(screen.getByLabelText(/first name/i)).toHaveValue('Bilal');
    await user.type(screen.getByLabelText(/^phone/i), '+92 300 1234567'); // email or phone is required to follow up
    await user.type(screen.getByPlaceholderText(/quote for 3 XP units/i), 'Where is my order?');
    await user.type(screen.getByLabelText(/what the customer asked/i), 'Order KH-1 has not arrived');
    await user.click(screen.getByRole('button', { name: /create inquiry/i }));

    expect(ApiRequests.createInquiry).toHaveBeenCalledWith(expect.objectContaining({ inbox: 'orders', subject: 'Where is my order?', assigneeId: 'auto', channel: 'phone', contact: expect.objectContaining({ firstName: 'Bilal', lastName: 'Khan' }) }));
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ reference: 'INQ-0001' }));
  });
});
