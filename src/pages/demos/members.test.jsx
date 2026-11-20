import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { makeStore } from '@/test/fixtures';
import { ApiRequests } from '@/service/ApiRequests';
import { memberEmails, membersPayload, validateMembers } from '@/components/records';
import NewBookingDrawer from './components/NewBookingDrawer';
import BookingMembers from './components/BookingMembers';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/service/ApiRequests', () => ({
  ApiRequests: { getStaff: vi.fn(), getContacts: vi.fn(), createBooking: vi.fn(), updateBookingMembers: vi.fn() },
}));

const sara = { id: 'u-7', firstName: 'Sara', lastName: 'Khan', fullName: 'Sara Khan', email: 'sara@airguard.test', jobTitle: 'Product specialist', role: { name: 'Sales Executive' } };
const omar = { id: 'c-1', firstName: 'Omar', lastName: 'Ali', email: 'omar@clinic.test', organization: { name: 'Smile Dental' } };

beforeEach(() => {
  vi.mocked(ApiRequests.getStaff).mockResolvedValue({ data: [sara] });
  vi.mocked(ApiRequests.getContacts).mockResolvedValue({ data: { results: [omar] } });
  vi.mocked(ApiRequests.createBooking).mockReset();
});

describe('member helpers', () => {
  test('payload, validation and distinct emails', () => {
    const members = [
      { kind: 'customer', contact: omar },
      { kind: 'new', key: 'n1', fields: { firstName: ' Hina ', lastName: '', email: 'hina@clinic.test', phone: '', organizationName: '' } },
      { kind: 'staff', user: sara },
    ];
    expect(membersPayload(members)).toEqual([{ contactId: 'c-1' }, { contact: { firstName: 'Hina', lastName: '', email: 'hina@clinic.test', phone: '', organizationName: '' } }, { userId: 'u-7' }]);
    expect(validateMembers(members)).toEqual({});
    expect(validateMembers([{ kind: 'staff', user: sara }])).toEqual({ members: 'Add at least one customer' });
    expect(validateMembers([{ kind: 'customer', contact: omar }, { kind: 'guest', key: 'g1', guest: { email: 'nope', name: '' } }])).toEqual({ g1: 'Enter a valid email' });
    expect(validateMembers([{ kind: 'guest', key: 'g1', guest: { email: 'a@b.test', name: '' } }])).toEqual({ members: 'Add at least one customer' });
    expect(validateMembers([{ kind: 'new', key: 'n2', fields: { firstName: 'X', lastName: '', email: '', phone: '', organizationName: '' } }])).toEqual({ n2: 'Add an email or a phone number' });
    expect(memberEmails({ members: [{ contact: omar }, { user: sara }, { contact: { ...omar, id: 'c-2', email: 'OMAR@clinic.test' } }, { contact: { firstName: 'NoMail' } }] })).toEqual(['omar@clinic.test', 'sara@airguard.test']);
  });
});

describe('NewBookingDrawer members', () => {
  test('pick a customer, add a new one and a team member; all go to the API in order', async () => {
    const user = userEvent.setup();
    vi.mocked(ApiRequests.createBooking).mockImplementation(async (body) => ({ data: { id: 'b1', reference: 'DEM-0001', ...body } }));
    render(
      <Provider store={makeStore()}>
        <MemoryRouter>
          <NewBookingDrawer open onClose={() => {}} />
        </MemoryRouter>
      </Provider>
    );

    await user.click(screen.getByRole('button', { name: /create request/i }));
    expect(screen.getByText('Add at least one customer')).toBeInTheDocument();

    const search = screen.getByRole('combobox', { name: /add members/i });
    await user.click(search);
    await user.click(await screen.findByRole('option', { name: /omar ali/i }));
    await user.type(search, 'Hina Raza');
    await user.click(screen.getByRole('option', { name: /add “hina raza” as a new customer/i }));
    await user.type(screen.getAllByLabelText(/^email/i).at(-1), 'hina@clinic.test');
    await user.click(search);
    await user.click(await screen.findByRole('option', { name: /sara khan/i }));

    // a colleague without a CRM account, invited by email
    await user.type(search, 'Bilal@AirGuard.test');
    await user.click(screen.getByRole('option', { name: /invite bilal@airguard.test by email/i }));
    expect(screen.getByText('Invited by email · joins from outside the CRM')).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText(/used in the greeting/i), 'Bilal Ahmed');

    // typing a CRM user's email offers that user, not an email invite
    await user.type(search, 'sara@airguard.test');
    expect(screen.queryByRole('option', { name: /invite sara@airguard.test/i })).not.toBeInTheDocument();
    await user.clear(search);

    expect(screen.getByText(/2 customers · 2 from the team/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /create request/i }));
    expect(ApiRequests.createBooking).toHaveBeenCalledWith(
      expect.objectContaining({
        members: [
          { contactId: 'c-1' },
          { contact: expect.objectContaining({ firstName: 'Hina', lastName: 'Raza', email: 'hina@clinic.test' }) },
          { userId: 'u-7' },
          { guest: { email: 'bilal@airguard.test', name: 'Bilal Ahmed' } },
        ],
      })
    );
  });
});

describe('BookingMembers panel', () => {
  test('lists customers and team, marks the main contact and who has no email', () => {
    const booking = {
      id: 'b1',
      reference: 'DEM-0001',
      status: 'scheduled',
      contactId: 'c-1',
      members: [
        { id: 'm1', kind: 'customer', contact: omar },
        { id: 'm2', kind: 'customer', contact: { id: 'c-2', firstName: 'Bilal', phone: '0300' } },
        { id: 'm3', kind: 'staff', user: sara },
        { id: 'm4', kind: 'guest', guest: { name: 'Bilal Ahmed', firstName: 'Bilal', lastName: 'Ahmed', email: 'bilal@airguard.test' } },
      ],
    };
    render(
      <Provider store={makeStore()}>
        <BookingMembers booking={booking} canEdit />
      </Provider>
    );
    expect(screen.getByText('Members · 4')).toBeInTheDocument();
    expect(screen.getByText('Bilal Ahmed')).toBeInTheDocument();
    expect(screen.getByText('Invited by email · no CRM account')).toBeInTheDocument();
    expect(screen.getByText('· main')).toBeInTheDocument();
    expect(screen.getByText(/0300 · no email/)).toBeInTheDocument();
    expect(screen.getAllByText('Customer')).toHaveLength(2);
    expect(screen.getAllByText('Team')).toHaveLength(2);
    expect(screen.getByRole('button', { name: /edit members/i })).toBeInTheDocument();
  });
});
