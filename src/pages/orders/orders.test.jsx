import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { makeStore } from '@/test/fixtures';
import { ApiRequests } from '@/service/ApiRequests';
import orders, { addShipmentAsyncThunk, getOrdersAsyncThunk } from '@/redux/pagesSlices/orderSlice';
import { addressPayload, itemsPayload, lineTotal, money, totalsOf, validateItems } from './orderUtils';
import { COUNTRY_OPTIONS, countryOptions } from '@/utils/countries';
import OrderFormDrawer from './components/OrderFormDrawer';
import OrderPage from './OrderPage';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/service/ApiRequests', () => ({
  ApiRequests: {
    getStaff: vi.fn(),
    getContacts: vi.fn(),
    createOrder: vi.fn(),
    getOrder: vi.fn(),
    getOrderActivity: vi.fn(),
    addShipment: vi.fn(),
    setOrderStatus: vi.fn(),
    getProducts: vi.fn(),
  },
}));

const OPTIONS = {
  currencies: ['USD', 'EUR'],
  defaultOrderCurrency: 'USD',
  orderSources: [{ value: 'manual', label: 'Added by staff' }, { value: 'website', label: 'Website' }],
  paymentMethods: [{ value: 'bank_transfer', label: 'Bank transfer' }],
  orderStatuses: [
    { value: 'pending', label: 'Pending', tone: 'accent' },
    { value: 'confirmed', label: 'Confirmed', tone: 'info' },
    { value: 'processing', label: 'Processing', tone: 'info' },
    { value: 'shipped', label: 'Shipped', tone: 'warning' },
    { value: 'delivered', label: 'Delivered', tone: 'success' },
    { value: 'cancelled', label: 'Cancelled', tone: 'neutral' },
  ],
  orderTransitions: { pending: ['confirmed', 'cancelled'], processing: ['confirmed', 'shipped', 'delivered', 'cancelled'] },
  paymentStatuses: [{ value: 'partially_paid', label: 'Part paid', tone: 'info' }],
  shipmentCarriers: [{ value: 'ups', label: 'UPS', group: 'National parcel', trackingUrl: 'https://ups/{n}' }, { value: 'dhl', label: 'DHL Express', group: 'International', trackingUrl: 'https://dhl/{n}' }],
  shipmentStatuses: [
    { value: 'pending', label: 'Preparing' },
    { value: 'in_transit', label: 'In transit', tone: 'info' },
    { value: 'delivered', label: 'Delivered', tone: 'success' },
  ],
  brands: [{ value: 'airguard', label: 'AirGuard' }],
};

const storeWithOptions = () => makeStore({ options: OPTIONS });

const omar = { id: 'c-1', firstName: 'Omar', lastName: 'Ali', email: 'omar@clinic.test', phone: '0300 1112223', organization: { name: 'Smile Dental' } };

beforeEach(() => {
  vi.mocked(ApiRequests.getStaff).mockResolvedValue({ data: [] });
  vi.mocked(ApiRequests.getContacts).mockResolvedValue({ data: { results: [omar] } });
  vi.mocked(ApiRequests.getOrderActivity).mockResolvedValue({ data: { results: [] } });
  vi.mocked(ApiRequests.getProducts).mockResolvedValue({ data: { results: [], stats: null } });
  Object.values(ApiRequests).forEach((fn) => fn.mockClear?.());
});

describe('order maths', () => {
  test('line totals, order totals, payload and validation', () => {
    const items = [
      { key: 'a', name: 'AirGuard XP', quantity: '3', unitPrice: '150000', discount: '' },
      { key: 'b', name: 'Filter', quantity: 2, unitPrice: 12500.5, discount: 1000 },
    ];
    expect(items.map(lineTotal)).toEqual([450000, 24001]);
    expect(totalsOf(items, { discountTotal: '5000', shippingFee: 2000, taxTotal: '' })).toEqual({ subtotal: 474001, total: 471001 });
    expect(itemsPayload(items)[0]).toEqual({ productId: null, name: 'AirGuard XP', brand: null, sku: null, quantity: 3, unitPrice: 150000, discount: 0 });
    expect(itemsPayload([{ ...items[0], productId: 'p-1' }])[0].productId).toBe('p-1');
    expect(validateItems([{ key: 'x', name: '', quantity: 1, unitPrice: 1 }])).toEqual({ x: 'Name the product' });
    expect(validateItems([{ key: 'x', name: 'A', quantity: 1, unitPrice: '' }])).toEqual({ x: 'Enter the unit price' });
    expect(validateItems([{ key: 'x', name: 'A', quantity: 1, unitPrice: 5, shipped: 2 }])).toEqual({ x: "2 already shipped, so the quantity can't be lower" });
    expect(validateItems([])).toEqual({ items: 'Add at least one item' });
    expect(money(1299.5, 'USD')).toBe('USD 1,299.50');
    expect(money(12500)).toBe('USD 12,500');
  });

  test('countries: ISO list, United States first, older free-text values stay selectable; country alone is no address', () => {
    expect(COUNTRY_OPTIONS.length).toBeGreaterThan(240);
    expect(COUNTRY_OPTIONS[0]).toEqual({ value: 'United States', label: 'United States', description: 'US' });
    expect(COUNTRY_OPTIONS.find((c) => c.description === 'CA').label).toBe('Canada');
    expect(countryOptions('Narnia')[0]).toEqual({ value: 'Narnia', label: 'Narnia', description: 'Saved value' });
    expect(countryOptions('Canada')).toBe(COUNTRY_OPTIONS);
    expect(addressPayload({ name: '', line1: ' ', country: 'United States' })).toBeNull();
    expect(addressPayload({ city: 'Chicago', country: 'United States' })).toEqual({ city: 'Chicago', country: 'United States' });
  });

  test('slice: shipment results replace the open order and its list row', () => {
    let s = orders(undefined, getOrdersAsyncThunk.fulfilled({ results: [{ id: 'o1', status: 'confirmed' }], page: 1, limit: 25, totalPages: 1, totalResults: 1 }, 'r'));
    s = orders(s, addShipmentAsyncThunk.fulfilled({ id: 'o1', status: 'shipped', emailed: true, shipmentId: 's1' }, 'r', {}));
    expect(s.current).toEqual({ id: 'o1', status: 'shipped' });
    expect(s.list.results[0]).toEqual({ id: 'o1', status: 'shipped' });
  });
});

describe('OrderFormDrawer', () => {
  test('from an inquiry: customer prefilled, items + live total, delivery name from the customer; sends the link', async () => {
    const user = userEvent.setup();
    vi.mocked(ApiRequests.createOrder).mockImplementation(async (body) => ({ data: { id: 'o-new', reference: 'ORD-0001', emailed: true, ...body } }));
    const onSaved = vi.fn();
    render(
      <Provider store={storeWithOptions()}>
        <MemoryRouter>
          <OrderFormDrawer open onClose={() => {}} onSaved={onSaved} defaults={{ contact: omar, inquiry: { id: 'q-1', reference: 'INQ-0007' }, brand: 'airguard', productName: 'AirGuard XP' }} />
        </MemoryRouter>
      </Provider>
    );

    expect(screen.getByText('INQ-0007')).toBeInTheDocument();
    expect(screen.getByText('Omar Ali')).toBeInTheDocument();
    expect(screen.getByLabelText('Item 1 name')).toHaveValue('AirGuard XP');
    expect(screen.getByLabelText('Recipient name')).toHaveValue('Omar Ali');
    expect(screen.getByLabelText('Recipient phone')).toHaveValue('0300 1112223');
    expect(screen.getByRole('combobox', { name: 'Country' })).toHaveTextContent('United States');

    // the price is required
    await user.click(screen.getByRole('button', { name: /record order/i }));
    expect(screen.getByText('Enter the unit price')).toBeInTheDocument();
    expect(ApiRequests.createOrder).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Item 1 quantity'));
    await user.type(screen.getByLabelText('Item 1 quantity'), '2');
    await user.type(screen.getByLabelText('Item 1 unit price'), '150000');
    await user.click(screen.getByRole('button', { name: /add item/i }));
    await user.type(screen.getByLabelText('Item 2 name'), 'Wall mount');
    await user.type(screen.getByLabelText('Item 2 unit price'), '3000');
    await user.type(screen.getByLabelText('Shipping'), '1500');
    expect(screen.getByTestId('order-total')).toHaveTextContent('USD 304,500');
    await user.type(screen.getByLabelText('City'), 'Lahore');

    await user.click(screen.getByRole('button', { name: /record order · usd 304,500/i }));
    expect(ApiRequests.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        contactId: 'c-1',
        inquiryId: 'q-1',
        bookingId: null,
        status: 'confirmed',
        currency: 'USD',
        shippingFee: 1500,
        notifyCustomer: true,
        items: [expect.objectContaining({ name: 'AirGuard XP', brand: 'airguard', quantity: 2, unitPrice: 150000 }), expect.objectContaining({ name: 'Wall mount', brand: 'airguard', unitPrice: 3000 })],
        shippingAddress: expect.objectContaining({ name: 'Omar Ali', city: 'Lahore', country: 'United States' }),
      })
    );
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ reference: 'ORD-0001' }));
  });
});

describe('OrderFormDrawer catalog picker', () => {
  test('picking a catalog product fills name, brand, SKU and price and sends the productId', async () => {
    const user = userEvent.setup();
    vi.mocked(ApiRequests.getProducts).mockResolvedValue({
      data: {
        results: [
          { id: 'p-xp', name: 'AirGuard XP', sku: 'XP', price: null, currency: 'USD', status: 'published', brand: { slug: 'airguard' } },
          { id: 'p-t19', name: 'Immune Defense Herbal Tea', sku: 'T19', price: 26.95, currency: 'USD', status: 'published', brand: { slug: 'arcane-herb' } },
          { id: 'p-old', name: 'Old model', sku: 'OLD', price: 5, currency: 'USD', status: 'archived', brand: { slug: 'airguard' } },
        ],
        stats: null,
      },
    });
    vi.mocked(ApiRequests.createOrder).mockImplementation(async (body) => ({ data: { id: 'o-new', reference: 'ORD-0002', ...body } }));
    render(
      <Provider store={storeWithOptions()}>
        <MemoryRouter>
          <OrderFormDrawer open onClose={() => {}} onSaved={() => {}} defaults={{ contact: omar }} />
        </MemoryRouter>
      </Provider>
    );

    await user.click(await screen.findByRole('combobox', { name: 'Item 1 catalog product' }));
    expect(screen.queryByRole('option', { name: /old model/i })).not.toBeInTheDocument(); // archived
    await user.click(screen.getByRole('option', { name: /immune defense/i }));
    expect(screen.getByLabelText('Item 1 name')).toHaveValue('Immune Defense Herbal Tea');
    expect(screen.getByLabelText('Item 1 SKU')).toHaveValue('T19');
    expect(screen.getByLabelText('Item 1 unit price')).toHaveValue(26.95);

    await user.clear(screen.getByLabelText('Item 1 quantity'));
    await user.type(screen.getByLabelText('Item 1 quantity'), '4');
    await user.click(screen.getByRole('button', { name: /record order/i }));
    expect(ApiRequests.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({ items: [expect.objectContaining({ productId: 'p-t19', name: 'Immune Defense Herbal Tea', brand: 'arcane-herb', sku: 'T19', quantity: 4, unitPrice: 26.95 })] })
    );
  });
});

describe('OrderPage', () => {
  const order = {
    id: 'o1',
    reference: 'ORD-0001',
    status: 'processing',
    source: 'manual',
    currency: 'USD',
    contact: omar,
    contactId: 'c-1',
    owner: null,
    ownerId: null,
    placedAt: '2026-11-10T10:00:00Z',
    confirmedAt: '2026-11-10T11:00:00Z',
    subtotal: 453000,
    discountTotal: 0,
    shippingFee: 0,
    taxTotal: 0,
    total: 453000,
    amountPaid: 100000,
    balanceDue: 353000,
    paymentStatus: 'partially_paid',
    paymentMethod: 'bank_transfer',
    shippingAddress: { name: 'Omar Ali', line1: '12 Mall Road', city: 'Lahore' },
    inquiry: { id: 'q-1', reference: 'INQ-0007', inbox: { key: 'product' } },
    items: [
      { id: 'i1', name: 'AirGuard XP', brand: 'airguard', quantity: 3, unitPrice: 150000, discount: 0, lineTotal: 450000, unshipped: 1 },
      { id: 'i2', name: 'Wall mount', quantity: 1, unitPrice: 3000, discount: 0, lineTotal: 3000, unshipped: 1 },
    ],
    shipments: [{ id: 's1', carrier: 'dhl', trackingNumber: '1234', trackingUrl: 'https://dhl/1234', status: 'in_transit', items: [{ orderItemId: 'i1', quantity: 2 }], shippedAt: '2026-11-11T09:00:00Z' }],
    fulfilment: { totalUnits: 4, allocatedUnits: 2, shippedUnits: 2, deliveredUnits: 0 },
  };

  test('progress, items, shipments with tracking, payment; adding a shipment ships what is left', async () => {
    const user = userEvent.setup();
    vi.mocked(ApiRequests.getOrder).mockResolvedValue({ data: order });
    vi.mocked(ApiRequests.addShipment).mockResolvedValue({ data: { ...order, status: 'shipped', emailed: true } });
    render(
      <Provider store={storeWithOptions()}>
        <MemoryRouter initialEntries={['/orders/o1']}>
          <Routes>
            <Route path="/orders/:orderId" element={<OrderPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );

    expect(await screen.findByText('Partly shipped · 2/4')).toBeInTheDocument();
    expect(screen.getByText('2 of 3 shipped')).toBeInTheDocument();
    expect(screen.getByText('DHL Express')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /track/i })).toHaveAttribute('href', 'https://dhl/1234');
    expect(screen.getByText('AirGuard XP × 2')).toBeInTheDocument();
    expect(screen.getByText('2 units still to ship')).toBeInTheDocument();
    expect(screen.getByText('USD 353,000')).toBeInTheDocument(); // balance due
    expect(screen.getByRole('link', { name: /INQ-0007/ })).toHaveAttribute('href', '/inquiries/product/q-1');

    // the next step is the shipment: everything left is preselected
    const header = screen.getAllByRole('button', { name: /add shipment/i })[0];
    await user.click(header);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Units of AirGuard XP')).toHaveValue(1);
    expect(within(dialog).getByLabelText('Units of Wall mount')).toHaveValue(1);
    await user.type(within(dialog).getByPlaceholderText(/7730/), '1Z999AA10123456784');
    await user.click(within(dialog).getByRole('button', { name: /^add shipment$/i }));
    expect(ApiRequests.addShipment).toHaveBeenCalledWith(
      'o1',
      expect.objectContaining({
        carrier: 'ups',
        trackingNumber: '1Z999AA10123456784',
        status: 'in_transit',
        notifyCustomer: true,
        items: [
          { orderItemId: 'i1', quantity: 1 },
          { orderItemId: 'i2', quantity: 1 },
        ],
      })
    );
  });
});
