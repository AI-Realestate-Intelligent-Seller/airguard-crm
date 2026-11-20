import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { makeStore, roles } from '@/test/fixtures';
import { ApiRequests } from '@/service/ApiRequests';
import SalesPage from './SalesPage';
import DealPage from './DealPage';
import LeadsPage from '@/pages/leads/LeadsPage';
import { linesValue, orderItemsFromDeal, shortMoney } from './salesUtils';
import { guessMapping, parseCsv, toLeadRows } from '@/pages/leads/components/ImportLeadsDialog';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/service/ApiRequests', () => ({
  ApiRequests: {
    getDeals: vi.fn(),
    getDealStats: vi.fn(),
    getDeal: vi.fn(),
    getDealActivity: vi.fn(),
    createDeal: vi.fn(),
    updateDeal: vi.fn(),
    setDealStage: vi.fn(),
    deleteDeal: vi.fn(),
    getLeads: vi.fn(),
    getLeadStats: vi.fn(),
    getLead: vi.fn(),
    getLeadActivity: vi.fn(),
    createLead: vi.fn(),
    updateLead: vi.fn(),
    convertLead: vi.fn(),
    deleteLead: vi.fn(),
    getStaff: vi.fn(),
    getProducts: vi.fn(),
    getBrands: vi.fn(),
    getContacts: vi.fn(),
    getProposals: vi.fn(),
    createProposal: vi.fn(),
    updateProposal: vi.fn(),
    sendProposal: vi.fn(),
    cancelProposal: vi.fn(),
    deleteProposal: vi.fn(),
    uploadProposalFile: vi.fn(),
    getProposalFile: vi.fn(),
    importLeads: vi.fn(),
    deleteLeads: vi.fn(),
  },
}));

const STAGES = [
  { value: 'new', label: 'New', tone: 'accent', probability: 10 },
  { value: 'qualified', label: 'Qualified', tone: 'info', probability: 25 },
  { value: 'demo_scheduled', label: 'Demo scheduled', tone: 'info', probability: 40 },
  { value: 'proposal_sent', label: 'Proposal sent', tone: 'warning', probability: 60 },
  { value: 'negotiation', label: 'Negotiation', tone: 'warning', probability: 80 },
  { value: 'won', label: 'Won', tone: 'success', probability: 100 },
  { value: 'lost', label: 'Lost', tone: 'neutral', probability: 0 },
];
const OPTIONS = {
  brands: [
    { value: 'airguard', label: 'AirGuard' },
    { value: 'king-hydrogen', label: 'King Hydrogen' },
    { value: 'arcane-herb', label: 'Arcane Herb' },
  ],
  dealStages: STAGES,
  dealSources: [
    { value: 'website', label: 'Website' },
    { value: 'phone', label: 'Phone' },
    { value: 'manual', label: 'Added by staff' },
  ],
  dealLostReasons: [
    { value: 'price', label: 'Price' },
    { value: 'timing', label: 'Timing / not now' },
  ],
  leadStatuses: [
    { value: 'new', label: 'New', tone: 'accent' },
    { value: 'contacted', label: 'Contacted', tone: 'info' },
    { value: 'qualified', label: 'Qualified', tone: 'success' },
    { value: 'converted', label: 'Sent to sales', tone: 'success' },
    { value: 'disqualified', label: 'Disqualified', tone: 'neutral' },
  ],
  leadSources: [
    { value: 'event', label: 'Event / trade show' },
    { value: 'manual', label: 'Added by staff' },
  ],
  bookingStatuses: [{ value: 'scheduled', label: 'Scheduled' }],
  proposalStatuses: [
    { value: 'draft', label: 'Draft', tone: 'neutral' },
    { value: 'scheduled', label: 'Scheduled', tone: 'info' },
    { value: 'sent', label: 'Sent', tone: 'success' },
  ],
};

const contact = { id: 'c-1', firstName: 'Nadia', lastName: 'Shah', email: 'nadia@smile.test', organization: { id: 'o-1', name: 'Smile Dental' } };
const rep = { id: 'u-5', firstName: 'Sara', lastName: 'Rep', fullName: 'Sara Rep', email: 'sara@x.io' };
const DEAL = {
  id: 'd-1',
  reference: 'DEAL-0001',
  title: 'Smile Dental · AirGuard',
  brand: 'airguard',
  stage: 'qualified',
  isOpen: true,
  probability: 25,
  value: 8400,
  currency: 'USD',
  source: 'website',
  contact,
  contactId: 'c-1',
  owner: rep,
  ownerId: rep.id,
  nextStep: 'Call to book a demo',
  nextStepAt: '2020-01-01T09:00:00Z',
  overdue: true,
  items: [{ id: 'di-1', productId: 'p-xp', name: 'AirGuard XP', sku: 'XP', quantity: 2, unitPrice: 4200, lineTotal: 8400 }],
  inquiry: { id: 'q-1', reference: 'INQ-0007', subject: 'Price for XP', inbox: { key: 'product', name: 'Product & sales' } },
  createdAt: '2026-11-19T10:00:00Z',
  updatedAt: '2026-11-19T10:00:00Z',
};
const KH = { ...DEAL, id: 'd-2', reference: 'DEAL-0002', title: 'King Hydrogen SimpleStill', brand: 'king-hydrogen', stage: 'negotiation', value: 1100, nextStep: null, nextStepAt: null, overdue: false, owner: null, ownerId: null, items: [] };
const STATS = {
  open: { count: 2, value: 9500, weighted: 2980 },
  byStage: {},
  wonMonth: { count: 3, value: 2253.9, website: { count: 2, value: 1153.9 }, team: { count: 1, value: 1100 } },
  winRate: 50,
  overdue: 1,
  unassigned: 1,
  mine: 0,
  currency: 'USD',
};

const routes = (
  <Routes>
    <Route path="/sales" element={<SalesPage />} />
    <Route path="/sales/:dealId" element={<DealPage />} />
    <Route path="/leads" element={<LeadsPage />} />
  </Routes>
);
const renderAt = (path, store = makeStore({ options: OPTIONS })) =>
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>{routes}</MemoryRouter>
    </Provider>
  );

beforeEach(() => {
  Object.values(ApiRequests).forEach((fn) => fn.mockReset?.());
  vi.mocked(ApiRequests.getDeals).mockResolvedValue({ data: { results: [DEAL, KH], page: 1, limit: 500, totalPages: 1, totalResults: 2 } });
  vi.mocked(ApiRequests.getDealStats).mockResolvedValue({ data: STATS });
  vi.mocked(ApiRequests.getDealActivity).mockResolvedValue({ data: { results: [] } });
  vi.mocked(ApiRequests.getStaff).mockResolvedValue({ data: [rep] });
  vi.mocked(ApiRequests.getProducts).mockResolvedValue({ data: { results: [] } });
  vi.mocked(ApiRequests.getProposals).mockResolvedValue({ data: [] });
});

describe('salesUtils', () => {
  test('short money, line values, deal lines → order rows', () => {
    expect(shortMoney(8400)).toBe('$8,400');
    expect(shortMoney(12450)).toBe('$12.5k');
    expect(shortMoney(26.95)).toBe('$26.95');
    expect(linesValue([{ quantity: 2, unitPrice: 4200 }, { quantity: '1', unitPrice: '350.5' }])).toBe(8750.5);
    expect(orderItemsFromDeal(DEAL)).toEqual([expect.objectContaining({ productId: 'p-xp', name: 'AirGuard XP', brand: 'airguard', quantity: 2, unitPrice: 4200 })]);
  });
});

describe('SalesPage', () => {
  test('board: deals in stage columns with totals; stats; move from the card menu; lost asks why', async () => {
    const user = userEvent.setup();
    vi.mocked(ApiRequests.setDealStage).mockImplementation(async (id, body) => ({ data: { ...KH, ...body, isOpen: !['won', 'lost'].includes(body.stage) } }));
    renderAt('/sales');

    const board = await screen.findByRole('list', { name: 'Pipeline' });
    const qualified = within(board).getByRole('listitem', { name: 'Qualified' });
    expect(within(qualified).getByText('Smile Dental · AirGuard')).toBeInTheDocument();
    expect(within(qualified).getAllByText('$8,400')).toHaveLength(2); // column total + card
    expect(within(qualified).getByText(/overdue/i)).toBeInTheDocument();
    const negotiation = within(board).getByRole('listitem', { name: 'Negotiation' });
    expect(within(negotiation).getByText('Unassigned')).toBeInTheDocument();
    expect(ApiRequests.getDeals).toHaveBeenCalledWith(expect.objectContaining({ status: 'open', limit: 500 }));
    expect(await screen.findByText('$9,500')).toBeInTheDocument(); // open pipeline
    expect(screen.getByText(/2 on the website, 1 by the team/)).toBeInTheDocument();

    await user.click(within(negotiation).getByRole('button', { name: 'Move DEAL-0002' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Mark won' }));
    expect(ApiRequests.setDealStage).toHaveBeenCalledWith('d-2', { stage: 'won' });
    expect(within(board).queryByText('King Hydrogen SimpleStill')).not.toBeInTheDocument(); // won deals leave the board

    await user.click(within(qualified).getByRole('button', { name: 'Move DEAL-0001' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Mark lost' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Mark lost' }));
    expect(within(dialog).getByText('Pick why the deal was lost')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('combobox', { name: 'Lost reason' }));
    await user.click(await screen.findByRole('option', { name: 'Price' }));
    await user.click(within(dialog).getByRole('button', { name: 'Mark lost' }));
    expect(ApiRequests.setDealStage).toHaveBeenLastCalledWith('d-1', { stage: 'lost', lostReason: 'price', lostNote: null });
  });

  test('sales reps: their own deals only, no owner filter', async () => {
    const repUser = { ...rep, role: roles[2], permissions: ['sales:read', 'sales:create', 'sales:update'], isActive: true };
    renderAt('/sales', makeStore({ user: repUser, options: OPTIONS }));
    expect(await screen.findByText('The deals assigned to you, from first contact to won or lost.')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Filter by owner' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /new deal/i })).toBeInTheDocument();
  });
});

describe('DealPage', () => {
  test('shows the deal, saves only what changed, wins it, then offers Create order', async () => {
    const user = userEvent.setup();
    vi.mocked(ApiRequests.getDeal).mockResolvedValue({ data: DEAL });
    vi.mocked(ApiRequests.updateDeal).mockImplementation(async (id, body) => ({ data: { ...DEAL, ...body, updatedAt: '2026-11-19T11:00:00Z' } }));
    vi.mocked(ApiRequests.setDealStage).mockImplementation(async (id, body) => ({ data: { ...DEAL, stage: body.stage, isOpen: false, closedAt: '2026-11-19T12:00:00Z' } }));
    renderAt('/sales/d-1');

    expect(await screen.findByRole('heading', { name: /smile dental · airguard/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /INQ-0007/ })).toHaveAttribute('href', '/inquiries/product/q-1');
    expect(screen.getByLabelText('Product 1 name')).toHaveValue('AirGuard XP');
    expect(screen.getByTestId('deal-value')).toHaveTextContent('USD 8,400');

    const step = screen.getByLabelText('Next step');
    await user.clear(step);
    await user.type(step, 'Send the proposal');
    await user.click(screen.getByRole('button', { name: /save changes/i }));
    expect(ApiRequests.updateDeal).toHaveBeenCalledWith('d-1', { nextStep: 'Send the proposal' });

    await user.click(screen.getByRole('button', { name: 'Won' }));
    expect(ApiRequests.setDealStage).toHaveBeenCalledWith('d-1', { stage: 'won' });
    expect(await screen.findByRole('button', { name: /create order/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reopen/i })).toBeInTheDocument();
  });
});

describe('Several customers', () => {
  test('deal page lists everyone on the deal; Make main reorders and saves the list', async () => {
    const user = userEvent.setup();
    const omar = { id: 'c-2', firstName: 'Omar', lastName: 'Khan', email: 'omar@smile.test', organization: { id: 'o-1', name: 'Smile Dental' } };
    const shared = { ...DEAL, contacts: [contact, omar] };
    vi.mocked(ApiRequests.getDeal).mockResolvedValue({ data: shared });
    vi.mocked(ApiRequests.updateDeal).mockImplementation(async (id, body) => ({ data: { ...shared, contact: omar, contacts: [omar, contact], updatedAt: '2026-11-19T11:00:00Z' } }));
    renderAt('/sales/d-1');

    const list = await screen.findByText('Omar Khan');
    expect(list).toBeInTheDocument();
    expect(screen.getByText('2 customers')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Make main' }));
    await user.click(screen.getByRole('button', { name: /save changes/i }));
    expect(ApiRequests.updateDeal).toHaveBeenCalledWith('d-1', { customers: [{ contactId: 'c-2' }, { contactId: 'c-1' }] });
  });

  test('new deal: several customers, one of them new', async () => {
    const user = userEvent.setup();
    vi.mocked(ApiRequests.getContacts).mockResolvedValue({ data: { results: [contact] } });
    vi.mocked(ApiRequests.createDeal).mockResolvedValue({ data: { ...DEAL, id: 'd-5', reference: 'DEAL-0005' } });
    renderAt('/sales');

    await user.click(await screen.findByRole('button', { name: /new deal/i }));
    const search = await screen.findByRole('combobox', { name: 'Add customers' });
    await user.click(search);
    await user.click(await screen.findByRole('option', { name: /nadia shah/i }));
    await user.type(screen.getByRole('combobox', { name: 'Add customers' }), 'Omar Khan');
    await user.click(await screen.findByRole('option', { name: /add “omar khan” as a new customer/i }));
    await user.type(screen.getByLabelText('Email'), 'omar@smile.test');
    expect(screen.queryByText(/airguard team/i)).not.toBeInTheDocument(); // customers only
    await user.click(screen.getByRole('combobox', { name: 'Brand' }));
    await user.click(await screen.findByRole('option', { name: 'AirGuard' }));
    await user.click(screen.getByRole('button', { name: /add deal/i }));
    expect(ApiRequests.createDeal).toHaveBeenCalledWith(
      expect.objectContaining({
        customers: [{ contactId: 'c-1' }, { contact: { firstName: 'Omar', lastName: 'Khan', email: 'omar@smile.test', phone: '', organizationName: '' } }],
        brand: 'airguard',
      })
    );
  });
});

describe('LeadsPage', () => {
  test('lists leads and sends a qualified one to sales', async () => {
    const user = userEvent.setup();
    const LEAD = { id: 'l-1', reference: 'LEAD-0001', status: 'qualified', source: 'event', brand: 'airguard', interest: 'XP for 3 operatories', contact, contactId: 'c-1', owner: null, ownerId: null, createdAt: '2026-11-19T10:00:00Z', updatedAt: '2026-11-19T10:00:00Z' };
    vi.mocked(ApiRequests.getLeads).mockResolvedValue({ data: { results: [LEAD], page: 1, limit: 25, totalPages: 1, totalResults: 1 } });
    vi.mocked(ApiRequests.getLeadStats).mockResolvedValue({ data: { byStatus: { qualified: 1 }, open: 1, convertedMonth: 0 } });
    vi.mocked(ApiRequests.getLead).mockResolvedValue({ data: LEAD });
    vi.mocked(ApiRequests.getLeadActivity).mockResolvedValue({ data: { results: [] } });
    vi.mocked(ApiRequests.convertLead).mockResolvedValue({
      data: { lead: { ...LEAD, status: 'converted', deal: { id: 'd-9', reference: 'DEAL-0009', title: 'XP for 3 operatories · Smile Dental' } }, deal: { id: 'd-9', reference: 'DEAL-0009', owner: rep } },
    });
    renderAt('/leads');

    await user.click(await screen.findByText('XP for 3 operatories'));
    const drawer = await screen.findByRole('dialog');
    expect(await within(drawer).findByText('nadia@smile.test')).toBeInTheDocument();
    await user.click(within(drawer).getByRole('button', { name: 'Send to sales' }));
    const confirm = (await screen.findAllByRole('dialog')).at(-1);
    await user.type(within(confirm).getByPlaceholderText('0'), '12600');
    await user.click(within(confirm).getByRole('button', { name: 'Send to sales' }));
    expect(ApiRequests.convertLead).toHaveBeenCalledWith('l-1', { ownerId: null, value: 12600 });
    expect(await within(drawer).findByText(/DEAL-0009/)).toBeInTheDocument();
  });
});

describe('Proposals', () => {
  test('write a proposal with a file and schedule it for later', async () => {
    const user = userEvent.setup();
    const omar = { id: 'c-2', firstName: 'Omar', lastName: 'Khan', email: 'omar@smile.test' };
    vi.mocked(ApiRequests.getDeal).mockResolvedValue({ data: { ...DEAL, contacts: [contact, omar] } });
    vi.mocked(ApiRequests.getProposals).mockResolvedValue({
      data: [{ id: 'pr-1', reference: 'PROP-0001', subject: 'First proposal', status: 'sent', sentAt: '2026-11-18T10:00:00Z', sentTo: ['nadia@smile.test'], files: [], updatedAt: '2026-11-18T10:00:00Z' }],
    });
    vi.mocked(ApiRequests.uploadProposalFile).mockResolvedValue({ data: { id: 'f-1', filename: 'XP proposal.pdf', mimeType: 'application/pdf', size: 2048 } });
    vi.mocked(ApiRequests.createProposal).mockImplementation(async (dealId, body) => ({ data: { id: 'pr-2', reference: 'PROP-0002', status: 'scheduled', scheduledAt: body.sendAt, ...body } }));
    renderAt('/sales/d-1');

    expect(await screen.findByText('First proposal')).toBeInTheDocument();
    expect(screen.getByText(/to nadia@smile.test/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'New proposal' }));
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByLabelText(/^subject/i)).toHaveValue('Proposal: Smile Dental · AirGuard');
    expect(within(drawer).getByLabelText(/^message/i)).toHaveValue('Hi Nadia and Omar,\n\n');
    await user.type(within(drawer).getByLabelText(/^message/i), 'Please find our proposal attached.');
    await user.upload(within(drawer).getByTestId('proposal-files'), new File(['%PDF'], 'XP proposal.pdf', { type: 'application/pdf' }));
    expect(await within(drawer).findByText('XP proposal.pdf')).toBeInTheDocument();

    await user.click(within(drawer).getByRole('radio', { name: 'Schedule' }));
    const when = within(drawer).getByLabelText('Send at');
    await user.clear(when);
    await user.type(when, '2030-01-15T09:30');
    await user.click(within(drawer).getByRole('button', { name: 'Schedule' }));
    expect(ApiRequests.createProposal).toHaveBeenCalledWith('d-1', {
      subject: 'Proposal: Smile Dental · AirGuard',
      message: 'Hi Nadia and Omar,\n\nPlease find our proposal attached.',
      recipientIds: ['c-1', 'c-2'],
      cc: [],
      includeProducts: true,
      fileIds: ['f-1'],
      sendAt: new Date('2030-01-15T09:30').toISOString(),
    });
  });
});

describe('Lead CSV import', () => {
  test('parses quoted CSV, guesses the columns and splits full names', () => {
    const rows = parseCsv('﻿Name,E-mail,Practice,Notes\r\n"Nadia Shah",nadia@x.test,"Smile Dental, LLC","Said ""call me"""\r\nOmar Khan,omar@x.test,,\n');
    expect(rows).toEqual([
      ['Name', 'E-mail', 'Practice', 'Notes'],
      ['Nadia Shah', 'nadia@x.test', 'Smile Dental, LLC', 'Said "call me"'],
      ['Omar Khan', 'omar@x.test', '', ''],
    ]);
    const mapping = guessMapping(rows[0]);
    expect(mapping).toEqual(['fullName', 'email', 'organizationName', 'notes']);
    expect(toLeadRows(rows.slice(1), mapping)).toEqual([
      { firstName: 'Nadia', lastName: 'Shah', email: 'nadia@x.test', organizationName: 'Smile Dental, LLC', notes: 'Said "call me"' },
      { firstName: 'Omar', lastName: 'Khan', email: 'omar@x.test' },
    ]);
  });

  test('upload a file, import, see what was skipped', async () => {
    const user = userEvent.setup();
    vi.mocked(ApiRequests.getLeads).mockResolvedValue({ data: { results: [], page: 1, limit: 25, totalPages: 0, totalResults: 0 } });
    vi.mocked(ApiRequests.getLeadStats).mockResolvedValue({ data: { byStatus: {}, open: 0, convertedMonth: 0 } });
    vi.mocked(ApiRequests.importLeads).mockResolvedValue({ data: { total: 2, created: 1, skipped: [{ row: 2, reason: 'Already on open lead LEAD-0001' }] } });
    renderAt('/leads');

    await user.click(await screen.findByRole('button', { name: /import csv/i }));
    const dialog = await screen.findByRole('dialog');
    const csv = new File(['First name,Last name,Email\nAna,Lopez,ana@x.test\nBen,,ben@x.test\n'], 'leads.csv', { type: 'text/csv' });
    await user.upload(within(dialog).getByTestId('csv-input'), csv);
    expect(await within(dialog).findByRole('button', { name: 'Import 2 people' })).toBeEnabled();
    await user.click(within(dialog).getByRole('button', { name: 'Import 2 people' }));
    expect(ApiRequests.importLeads).toHaveBeenCalledWith({
      rows: [
        { firstName: 'Ana', lastName: 'Lopez', email: 'ana@x.test' },
        { firstName: 'Ben', email: 'ben@x.test' },
      ],
      offset: 0,
      source: 'import',
      brand: null,
      ownerId: null,
    });
    expect(await within(dialog).findByText('1 of 2 imported')).toBeInTheDocument();
    expect(within(dialog).getByText('Already on open lead LEAD-0001')).toBeInTheDocument();
    expect(within(dialog).getByText('Row 3')).toBeInTheDocument(); // spreadsheet row (header is row 1)
  });
});

describe('Lead import in batches, send to sales from the list', () => {
  const emptyList = () => {
    vi.mocked(ApiRequests.getLeadStats).mockResolvedValue({ data: { byStatus: {}, open: 0, convertedMonth: 0 } });
  };

  test('a big file goes up in batches; skipped rows keep their place in the file', async () => {
    const user = userEvent.setup();
    emptyList();
    vi.mocked(ApiRequests.getLeads).mockResolvedValue({ data: { results: [], page: 1, limit: 25, totalPages: 0, totalResults: 0 } });
    vi.mocked(ApiRequests.importLeads).mockImplementation(async ({ rows, offset }) => ({
      data: { total: rows.length, created: rows.length - 1, skipped: [{ row: offset + 1, reason: 'Already on open lead LEAD-0001' }] },
    }));
    renderAt('/leads');

    await user.click(await screen.findByRole('button', { name: /import csv/i }));
    const dialog = await screen.findByRole('dialog');
    const lines = Array.from({ length: 300 }, (_, i) => `Person ${i},p${i}@x.test`).join('\n');
    await user.upload(within(dialog).getByTestId('csv-input'), new File([`Name,Email\n${lines}\n`], 'big.csv', { type: 'text/csv' }));
    await user.click(await within(dialog).findByRole('button', { name: 'Import 300 people' }));

    expect(await within(dialog).findByText('298 of 300 imported')).toBeInTheDocument();
    expect(ApiRequests.importLeads).toHaveBeenCalledTimes(2);
    expect(vi.mocked(ApiRequests.importLeads).mock.calls.map(([b]) => [b.offset, b.rows.length])).toEqual([
      [0, 250],
      [250, 50],
    ]);
    expect(within(dialog).getByText('Row 252')).toBeInTheDocument(); // data row 251 = spreadsheet row 252
  });

  test('qualified leads have Send to sales right in the list (others first need qualifying)', async () => {
    const user = userEvent.setup();
    emptyList();
    const LEAD = { id: 'l-7', reference: 'LEAD-0007', status: 'qualified', source: 'import', contact, contactId: 'c-1', owner: null, createdAt: '2026-11-19T10:00:00Z', updatedAt: '2026-11-19T10:00:00Z' };
    const NEW = { ...LEAD, id: 'l-8', reference: 'LEAD-0008', status: 'new' };
    vi.mocked(ApiRequests.getLeads).mockResolvedValue({ data: { results: [LEAD, NEW], page: 1, limit: 25, totalPages: 1, totalResults: 2 } });
    vi.mocked(ApiRequests.convertLead).mockResolvedValue({ data: { lead: { ...LEAD, status: 'converted' }, deal: { id: 'd-9', reference: 'DEAL-0009', owner: rep } } });
    renderAt('/leads');

    await user.click(await screen.findByRole('button', { name: 'Send LEAD-0007 to sales' }));
    expect(screen.queryByRole('button', { name: 'Send LEAD-0008 to sales' })).not.toBeInTheDocument();
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Send to sales' }));
    expect(ApiRequests.convertLead).toHaveBeenCalledWith('l-7', { ownerId: null });
    expect(ApiRequests.getLead).not.toHaveBeenCalled(); // the drawer didn't open
  });
});

describe('Deal progress', () => {
  test('the stage line is read-only (done / current / upcoming); the ⋮ menu changes the stage', async () => {
    const user = userEvent.setup();
    vi.mocked(ApiRequests.getDeal).mockResolvedValue({ data: { ...DEAL, stage: 'demo_scheduled' } });
    vi.mocked(ApiRequests.setDealStage).mockImplementation(async (id, body) => ({ data: { ...DEAL, stage: body.stage } }));
    renderAt('/sales/d-1');

    const progress = await screen.findByRole('list', { name: 'Deal progress' });
    const steps = within(progress).getAllByRole('listitem');
    expect(steps).toHaveLength(6);
    expect(within(progress).queryAllByRole('button')).toHaveLength(0); // nothing to click by mistake
    expect(steps[1]).toHaveTextContent('(done)');
    expect(steps[2]).toHaveAttribute('aria-current', 'step');
    expect(steps[2]).toHaveTextContent('Demo scheduled');
    expect(steps[5]).toHaveTextContent('Won or lost');

    await user.click(screen.getByRole('button', { name: 'Change stage' }));
    expect(screen.queryByRole('menuitem', { name: 'Demo scheduled' })).not.toBeInTheDocument(); // already there
    await user.click(screen.getByRole('menuitem', { name: 'Proposal sent' }));
    expect(ApiRequests.setDealStage).toHaveBeenCalledWith('d-1', { stage: 'proposal_sent' });
  });
});

describe('Multi-select', () => {
  test('select leads and delete them together', async () => {
    const user = userEvent.setup();
    vi.mocked(ApiRequests.getLeadStats).mockResolvedValue({ data: { byStatus: {}, open: 2, convertedMonth: 0 } });
    const base = { status: 'new', source: 'import', contact, contactId: 'c-1', owner: null, createdAt: '2026-11-19T10:00:00Z', updatedAt: '2026-11-19T10:00:00Z' };
    vi.mocked(ApiRequests.getLeads).mockResolvedValue({ data: { results: [{ ...base, id: 'l-1', reference: 'LEAD-0001' }, { ...base, id: 'l-2', reference: 'LEAD-0002' }, { ...base, id: 'l-3', reference: 'LEAD-0003' }], page: 1, limit: 25, totalPages: 1, totalResults: 3 } });
    vi.mocked(ApiRequests.deleteLeads).mockResolvedValue({ data: { deleted: 2 } });
    renderAt('/leads');

    await user.click(await screen.findByRole('checkbox', { name: /select LEAD-0001/i }));
    await user.click(screen.getByRole('checkbox', { name: /select LEAD-0003/i }));
    expect(screen.getByText('2 leads selected')).toBeInTheDocument();
    expect(ApiRequests.getLead).not.toHaveBeenCalled(); // ticking a box doesn't open the lead
    await user.click(within(screen.getByRole('region', { name: 'Selected rows' })).getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Delete 2 leads?')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(ApiRequests.deleteLeads).toHaveBeenCalledWith(['l-1', 'l-3']);

    // the header box selects every row shown
    await user.click(await screen.findByRole('checkbox', { name: 'Select every row shown' }));
    expect(screen.getByText('3 leads selected')).toBeInTheDocument();
  });
});
