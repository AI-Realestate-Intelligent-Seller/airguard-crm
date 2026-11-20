import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { makeStore } from '@/test/fixtures';
import { ApiRequests } from '@/service/ApiRequests';
import ProductsPage from './ProductsPage';
import ProductEditorPage from './ProductEditorPage';
import { fromProduct, priceLabel, toBody, validate } from './productUtils';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/service/ApiRequests', () => ({
  ApiRequests: {
    getProducts: vi.fn(),
    getProduct: vi.fn(),
    getBrands: vi.fn(),
    getProductActivity: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
    setProductStatus: vi.fn(),
    reorderProducts: vi.fn(),
    deleteProduct: vi.fn(),
    updateBrand: vi.fn(),
    uploadImage: vi.fn(),
  },
}));

const OPTIONS = {
  currencies: ['USD', 'EUR'],
  brands: [
    { value: 'airguard', label: 'AirGuard' },
    { value: 'king-hydrogen', label: 'King Hydrogen' },
    { value: 'arcane-herb', label: 'Arcane Herb' },
  ],
  productStatuses: [
    { value: 'draft', label: 'Draft', tone: 'neutral' },
    { value: 'published', label: 'Published', tone: 'success' },
    { value: 'archived', label: 'Archived', tone: 'warning' },
  ],
  productTypes: [
    { value: 'dental-technology', label: 'Dental technology', brand: 'airguard' },
    { value: 'water-distillation', label: 'Water distillation', brand: 'king-hydrogen' },
    { value: 'premium-water', label: 'Premium water / wellness', brand: 'king-hydrogen' },
    { value: 'herbal-tea', label: 'Herbal tea / infusion', brand: 'arcane-herb' },
    { value: 'accessory', label: 'Accessory', brand: 'arcane-herb' },
  ],
  productSpecLabels: { airguard: ['Dimensions', 'Lighting'], 'king-hydrogen': ['Item #'], 'arcane-herb': [] },
};

const BRANDS = [
  { id: 'b-ag', slug: 'airguard', name: 'AirGuard', counts: { total: 1, published: 1 } },
  { id: 'b-kh', slug: 'king-hydrogen', name: 'King Hydrogen', counts: { total: 1, draft: 1 } },
  { id: 'b-ah', slug: 'arcane-herb', name: 'Arcane Herb', counts: { total: 1, published: 1 } },
];
const brandRef = (b) => ({ id: b.id, slug: b.slug, name: b.name });

const XP = {
  id: 'p-xp',
  brandId: 'b-ag',
  brand: brandRef(BRANDS[0]),
  sku: 'XP',
  slug: 'airguard-xp',
  name: 'AirGuard XP',
  productType: 'dental-technology',
  role: 'Flagship model',
  summary: 'AirGuard™ XP is the most technologically advanced aerosol guard.',
  features: [{ label: 'Integrated HD camera' }],
  specs: [{ label: 'Dimensions', value: '26.66 × 15.87 × 7 in' }],
  price: null,
  currency: 'USD',
  status: 'published',
  featured: true,
  sortOrder: 0,
  publishedAt: '2026-11-19T10:00:00Z',
  updatedAt: '2026-11-19T10:00:00Z',
  images: [
    { id: 'pm-1', mediaId: 'm-1', url: '/api/v1/media/m-1', altText: 'AirGuard XP', position: 0 },
    { id: 'pm-2', mediaId: 'm-2', url: '/api/v1/media/m-2', altText: null, position: 1 },
  ],
  imageUrl: '/api/v1/media/m-1',
};
const KING_GUARD = { ...XP, id: 'p-kg', brandId: 'b-kh', brand: brandRef(BRANDS[1]), sku: 'King Guard', slug: 'king-guard', name: 'King Guard', productType: 'premium-water', role: 'Closed-door variation', status: 'draft', featured: false, images: [], imageUrl: undefined };
const T19 = { ...XP, id: 'p-t19', brandId: 'b-ah', brand: brandRef(BRANDS[2]), sku: 'T19', slug: 't19-immune-defense', name: 'Immune Defense Herbal Tea', productType: 'herbal-tea', role: 'Active catalog SKU', price: 26.95, featured: false };

const renderAt = (path, store = makeStore({ options: OPTIONS })) =>
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/new" element={<ProductEditorPage />} />
          <Route path="/products/:productId" element={<ProductEditorPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );

beforeEach(() => {
  Object.values(ApiRequests).forEach((fn) => fn.mockReset?.());
  vi.mocked(ApiRequests.getProducts).mockResolvedValue({ data: { results: [XP, KING_GUARD, T19], stats: { total: 3 } } });
  vi.mocked(ApiRequests.getBrands).mockResolvedValue({ data: BRANDS });
  vi.mocked(ApiRequests.getProductActivity).mockResolvedValue({ data: { results: [] } });
});

describe('productUtils', () => {
  test('body has only what changed; lists compare by content; empty price is "on request"', () => {
    const form = fromProduct(XP);
    expect(toBody(form, XP)).toEqual({});
    expect(toBody({ ...form, price: '4999' }, XP)).toEqual({ price: 4999 });
    expect(toBody({ ...form, features: [...form.features, { key: 'n', label: '  ' }] }, XP)).toEqual({}); // blank rows dropped
    expect(toBody({ ...form, images: [...form.images].reverse() }, XP)).toEqual({
      images: [
        { mediaId: 'm-2', altText: null },
        { mediaId: 'm-1', altText: 'AirGuard XP' },
      ],
    });
    expect(priceLabel(XP)).toBe('Price on request');
    expect(priceLabel(T19)).toBe('$26.95');
    expect(validate({ ...form, sku: '', specs: [{ key: 'a', label: 'Width', value: '' }] })).toEqual({ sku: 'Enter the SKU / code', specs: 'Every specification needs a label and a value' });
  });
});

describe('ProductsPage', () => {
  test('brand tiles with counts, filtering by brand and status, price on request', async () => {
    const user = userEvent.setup();
    renderAt('/products');
    const grid = await screen.findByRole('list', { name: 'Products' });
    expect(within(grid).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByRole('tab', { name: /all brands.*3 products · 2 on the website/i })).toHaveAttribute('aria-selected', 'true');
    expect(within(grid).getAllByText('Price on request')).toHaveLength(2); // XP and King Guard have no published price
    expect(within(grid).getByText('$26.95')).toBeInTheDocument();
    expect(within(grid).getByText('No image yet')).toBeInTheDocument(); // King Guard
    expect(screen.getByText(/choose a brand above to change its display order/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /king hydrogen/i }));
    expect(within(screen.getByRole('list', { name: 'Products' })).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.queryByText(/drag products to change the order/i)).not.toBeInTheDocument(); // one product: nothing to reorder

    await user.click(screen.getByRole('tab', { name: /all brands/i }));
    await user.click(screen.getByRole('radio', { name: /drafts/i }));
    const drafts = within(screen.getByRole('list', { name: 'Products' })).getAllByRole('listitem');
    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toHaveTextContent('King Guard');
  });
});

describe('ProductEditorPage', () => {
  test('new product: brand sets the type, several images upload at once, features and specs are sent in order', async () => {
    const user = userEvent.setup();
    let n = 0;
    vi.mocked(ApiRequests.uploadImage).mockImplementation(async () => {
      n += 1;
      return { data: { id: `m-new-${n}`, url: `/api/v1/media/m-new-${n}` } };
    });
    vi.mocked(ApiRequests.createProduct).mockImplementation(async (body) => ({ data: { ...T19, ...body, id: 'p-new', status: 'draft', images: [] } }));
    renderAt('/products/new?brand=arcane-herb');

    // brand from the URL; Arcane Herb has two types so one must be chosen
    expect(await screen.findByRole('combobox', { name: 'Brand' })).toHaveTextContent('Arcane Herb');
    expect(screen.queryByRole('button', { name: 'Archive' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /save draft/i }));
    expect(screen.getByText('Name the product')).toBeInTheDocument();
    expect(screen.getByText('Choose the product type')).toBeInTheDocument();
    expect(ApiRequests.createProduct).not.toHaveBeenCalled();

    await user.click(screen.getByRole('combobox', { name: 'Product type' }));
    await user.click(screen.getByRole('option', { name: /herbal tea/i }));
    await user.type(screen.getByLabelText(/product name/i), 'Immune Defense Herbal Tea');
    await user.type(screen.getByLabelText(/sku/i), 'T19');
    await user.type(screen.getByLabelText(/^price/i), '26.95');

    const files = [new File(['a'], 'front.png', { type: 'image/png' }), new File(['b'], 'back.png', { type: 'image/png' })];
    await user.upload(screen.getByTestId('gallery-input'), files);
    expect(await screen.findAllByAltText(/immune defense|alt text/i)).toHaveLength(2);
    expect(screen.getByText('Main')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Make image 2 the main image' }));
    await user.type(screen.getByLabelText('Alt text for image 1'), 'Back of the pack');

    await user.click(screen.getByRole('button', { name: /add feature/i }));
    await user.type(screen.getByLabelText('Feature 1'), 'Plant-based herbal tea');
    await user.click(screen.getByRole('button', { name: /add specification/i }));
    await user.type(screen.getByLabelText('Specification 1 label'), 'Size');
    await user.type(screen.getByLabelText('Specification 1 value'), '20 bags');

    await user.click(screen.getByRole('button', { name: /save draft/i }));
    expect(ApiRequests.createProduct).toHaveBeenCalledWith({
      brandId: 'b-ah',
      sku: 'T19',
      name: 'Immune Defense Herbal Tea',
      productType: 'herbal-tea',
      currency: 'USD',
      price: 26.95,
      featured: false,
      features: [{ label: 'Plant-based herbal tea' }],
      specs: [{ label: 'Size', value: '20 bags' }],
      images: [
        { mediaId: 'm-new-2', altText: 'Back of the pack' },
        { mediaId: 'm-new-1', altText: null },
      ],
    });
  });

  test('existing product: loads, spec suggestions from the documents, saves only changes, archive asks first', async () => {
    const user = userEvent.setup();
    vi.mocked(ApiRequests.getProduct).mockResolvedValue({ data: XP });
    vi.mocked(ApiRequests.updateProduct).mockImplementation(async (id, body) => ({ data: { ...XP, ...body } }));
    vi.mocked(ApiRequests.setProductStatus).mockResolvedValue({ data: { ...XP, status: 'archived' } });
    renderAt('/products/p-xp');

    expect(await screen.findByLabelText(/product name/i)).toHaveValue('AirGuard XP');
    expect(screen.getByText('Price on request')).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: /airguard xp/i }).length).toBeGreaterThan(0);
    // "Dimensions" is already used, so only "Lighting" is suggested
    await user.click(screen.getByRole('button', { name: 'Lighting' }));
    await user.type(screen.getByLabelText('Specification 2 value'), 'LED side strips');
    await user.click(screen.getByRole('button', { name: /save changes/i }));
    expect(ApiRequests.updateProduct).toHaveBeenCalledWith('p-xp', {
      specs: [
        { label: 'Dimensions', value: '26.66 × 15.87 × 7 in' },
        { label: 'Lighting', value: 'LED side strips' },
      ],
    });

    expect(screen.queryByText('Website', { selector: 'h2,h3' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Archive' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Archive' }));
    expect(ApiRequests.setProductStatus).toHaveBeenCalledWith('p-xp', 'archived');
  });

  test('read-only for roles without products:update', async () => {
    vi.mocked(ApiRequests.getProduct).mockResolvedValue({ data: XP });
    const viewer = { id: 'u-9', firstName: 'View', lastName: 'Only', email: 'v@x.io', permissions: ['products:read'], role: { slug: 'marketing', permissions: ['products:read'] } };
    renderAt('/products/p-xp', makeStore({ user: viewer, options: OPTIONS }));
    expect(await screen.findByText(/you can view this product but not edit it/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save/i })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/product name/i)).toBeDisabled();
  });
});
