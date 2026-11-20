/** Money and line-item helpers shared by the order pages (mirror the API's maths). */

const round = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** "USD 12,500" / "USD 1,299.50": no decimals for whole amounts. */
export const money = (amount, currency = 'USD') => {
  if (amount === null || amount === undefined || amount === '') return '—';
  const n = Number(amount);
  return `${currency} ${n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
};

/** Number input value → number ('' stays 0). */
export const num = (v) => (v === '' || v === null || v === undefined ? 0 : Number(v));

export const lineTotal = (i) => round(Math.max(0, num(i.quantity) * num(i.unitPrice) - num(i.discount)));

export const totalsOf = (items, { discountTotal, shippingFee, taxTotal }) => {
  const subtotal = round(items.reduce((n, i) => n + lineTotal(i), 0));
  return { subtotal, total: round(Math.max(0, subtotal - num(discountTotal) + num(shippingFee) + num(taxTotal))) };
};

let seq = 0;
export const emptyItem = (brand = '') => ({ key: `new-${Date.now()}-${(seq += 1)}`, productId: null, name: '', brand, sku: '', quantity: 1, unitPrice: '', discount: '' });

/** API items → editor rows (kept ids let the API keep shipped lines). */
export const itemsFromOrder = (order) =>
  (order?.items || []).map((i) => ({ key: i.id, id: i.id, productId: i.productId || null, name: i.name, brand: i.brand || '', sku: i.sku || '', quantity: i.quantity, unitPrice: i.unitPrice, discount: i.discount || '', unshipped: i.unshipped, shipped: i.quantity - (i.unshipped ?? i.quantity) }));

export const itemsPayload = (items) =>
  items.map((i) => ({
    ...(i.id && { id: i.id }),
    productId: i.productId || null,
    name: i.name.trim(),
    brand: i.brand || null,
    sku: i.sku?.trim() || null,
    quantity: Math.max(1, Math.round(num(i.quantity))),
    unitPrice: round(i.unitPrice),
    discount: round(i.discount),
  }));

/** { items } when the list is empty, or { [key]: message } per bad row; {} when fine. */
export const validateItems = (items) => {
  const e = {};
  if (!items.length) e.items = 'Add at least one item';
  items.forEach((i) => {
    if (!i.name.trim()) e[i.key] = 'Name the product';
    else if (!(num(i.quantity) >= 1)) e[i.key] = 'Quantity must be at least 1';
    else if (i.unitPrice === '' || num(i.unitPrice) < 0) e[i.key] = 'Enter the unit price';
    else if (i.shipped && num(i.quantity) < i.shipped) e[i.key] = `${i.shipped} already shipped, so the quantity can't be lower`;
  });
  return e;
};

export const unitsOf = (order) => (order?.items || []).reduce((n, i) => n + i.quantity, 0);

/** One-line address. */
export const addressLine = (a) => (a ? [a.line1, a.line2, a.city, a.region, a.postalCode, a.country].filter(Boolean).join(', ') : '');

export const EMPTY_ADDRESS = { name: '', phone: '', line1: '', line2: '', city: '', region: '', postalCode: '', country: '' };

/** null when nothing but the (pre-filled) country was entered. */
export const addressPayload = (a) => {
  const clean = Object.fromEntries(Object.entries(a || {}).map(([k, v]) => [k, (v || '').trim()]));
  return Object.entries(clean).some(([k, v]) => k !== 'country' && v) ? clean : null;
};
