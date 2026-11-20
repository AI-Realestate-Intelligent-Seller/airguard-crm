/**
 * Product form helpers. The fields mirror the Phase 1 "Portfolio SKU Map" (SKU / code, product
 * name, type, current role, price, commercial positioning, primary source) plus website content.
 */
import { formatMoney } from '@/utils/format';

export const EMPTY = {
  brandId: '',
  sku: '',
  name: '',
  productType: '',
  role: '',
  slug: '',
  summary: '',
  description: '',
  bestFor: '',
  features: [], // [{ key, label }]
  specs: [], // [{ key, label, value }]
  price: '',
  currency: 'USD',
  positioning: '',
  sourceUrl: '',
  notes: '',
  featured: false,
  images: [], // [{ key, mediaId, url, altText }]
};

let seq = 0;
export const rowKey = () => `row-${Date.now()}-${(seq += 1)}`;

/** API product → form state (lists get stable keys for React and drag & drop). */
export const fromProduct = (p) => {
  if (!p) return { ...EMPTY };
  const text = (k) => (p[k] === null || p[k] === undefined ? '' : String(p[k]));
  return {
    brandId: p.brandId || '',
    sku: text('sku'),
    name: text('name'),
    productType: text('productType'),
    role: text('role'),
    slug: text('slug'),
    summary: text('summary'),
    description: text('description'),
    bestFor: text('bestFor'),
    features: (p.features || []).map((f) => ({ key: rowKey(), label: f.label })),
    specs: (p.specs || []).map((s) => ({ key: rowKey(), label: s.label, value: s.value })),
    price: text('price'),
    currency: p.currency || 'USD',
    positioning: text('positioning'),
    sourceUrl: text('sourceUrl'),
    notes: text('notes'),
    featured: !!p.featured,
    images: [...(p.images || [])].sort((a, b) => a.position - b.position).map((i) => ({ key: i.mediaId, mediaId: i.mediaId, url: i.url, altText: i.altText || '' })),
  };
};

const TEXT = ['brandId', 'sku', 'name', 'productType', 'role', 'slug', 'summary', 'description', 'bestFor', 'currency', 'positioning', 'sourceUrl', 'notes'];

const featuresOut = (rows) => rows.map((r) => ({ label: r.label.trim() })).filter((r) => r.label);
const specsOut = (rows) => rows.map((r) => ({ label: r.label.trim(), value: r.value.trim() })).filter((r) => r.label && r.value);
const imagesOut = (rows) => rows.map((r) => ({ mediaId: r.mediaId, altText: r.altText.trim() || null }));
const priceOut = (v) => (String(v).trim() === '' ? null : Number(v));

/** API body: only what changed (everything when creating). */
export const toBody = (form, original) => {
  const base = fromProduct(original);
  const out = {};
  TEXT.forEach((k) => {
    if (!original || form[k].trim() !== base[k].trim()) out[k] = form[k].trim();
  });
  if (!original || priceOut(form.price) !== priceOut(base.price)) out.price = priceOut(form.price);
  if (!original || form.featured !== base.featured) out.featured = form.featured;
  [
    ['features', featuresOut],
    ['specs', specsOut],
    ['images', imagesOut],
  ].forEach(([k, fn]) => {
    if (!original || JSON.stringify(fn(form[k])) !== JSON.stringify(fn(base[k]))) out[k] = fn(form[k]);
  });
  if (!original) {
    if (!out.slug) delete out.slug;
    // optional text left empty: let the API default it
    ['role', 'summary', 'description', 'bestFor', 'positioning', 'sourceUrl', 'notes'].forEach((k) => {
      if (!out[k]) delete out[k];
    });
  }
  return out;
};

export const validate = (f) => {
  const e = {};
  if (!f.brandId) e.brandId = 'Choose the brand';
  if (!f.name.trim()) e.name = 'Name the product';
  if (!f.sku.trim()) e.sku = 'Enter the SKU / code';
  else if (!/^[A-Za-z0-9][A-Za-z0-9 ._/-]*$/.test(f.sku.trim())) e.sku = 'Letters, numbers, spaces, dots, dashes and slashes';
  if (!f.productType) e.productType = 'Choose the product type';
  if (String(f.price).trim() !== '' && (Number.isNaN(Number(f.price)) || Number(f.price) < 0)) e.price = 'Enter a valid price, or leave empty';
  if (f.slug && !/^[a-z0-9-]+$/.test(f.slug)) e.slug = 'Lowercase letters, numbers and dashes';
  if (f.sourceUrl && !/^https?:\/\/\S+$/i.test(f.sourceUrl)) e.sourceUrl = 'Must start with https://';
  if (f.specs.some((s) => (s.label.trim() && !s.value.trim()) || (!s.label.trim() && s.value.trim()))) e.specs = 'Every specification needs a label and a value';
  return e;
};

export const slugify = (t) =>
  String(t || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

/** "USD 26.95" style is used on orders; the catalog shows "$26.95" or "Price on request". */
export const priceLabel = (p) => (p.price === null || p.price === undefined || p.price === '' ? 'Price on request' : formatMoney(Number(p.price), p.currency || 'USD'));

/** Product types allowed for one brand (the backend's productTypes carry `brand`). */
export const typesForBrand = (types, brandSlug) => (brandSlug ? types.filter((t) => t.brand === brandSlug) : types);
