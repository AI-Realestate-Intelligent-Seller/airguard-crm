/** Deal helpers shared by the sales pages (mirror the API's maths). */
import { money, num } from '@/pages/orders/orderUtils';

export { money };

const round = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** The board's columns: every open stage, in order. */
export const OPEN_STAGES = ['new', 'qualified', 'demo_scheduled', 'proposal_sent', 'negotiation'];
export const isOpenStage = (stage) => OPEN_STAGES.includes(stage);

/** "$12.4k" style for tight spaces; whole dollars below 10k. */
export const shortMoney = (amount, currency = 'USD') => {
  const n = Number(amount) || 0;
  const symbol = currency === 'USD' ? '$' : `${currency} `;
  if (n >= 1e6) return `${symbol}${round(n / 1e6).toLocaleString('en-US', { maximumFractionDigits: 1 })}M`;
  if (n >= 1e4) return `${symbol}${(n / 1e3).toLocaleString('en-US', { maximumFractionDigits: 1 })}k`;
  return `${symbol}${n.toLocaleString('en-US', { maximumFractionDigits: n % 1 ? 2 : 0 })}`;
};

let seq = 0;
export const emptyLine = () => ({ key: `line-${Date.now()}-${(seq += 1)}`, productId: null, name: '', sku: '', quantity: 1, unitPrice: '' });

export const linesFromDeal = (deal) =>
  (deal?.items || []).map((i) => ({ key: i.id, productId: i.productId || null, name: i.name, sku: i.sku || '', quantity: i.quantity, unitPrice: i.unitPrice }));

export const lineTotal = (l) => round(Math.max(0, num(l.quantity) * num(l.unitPrice)));
export const linesValue = (lines) => round(lines.reduce((n, l) => n + lineTotal(l), 0));

export const linesPayload = (lines) =>
  lines.map((l) => ({
    productId: l.productId || null,
    name: l.name.trim(),
    sku: l.sku?.trim() || null,
    quantity: Math.max(1, Math.round(num(l.quantity))),
    unitPrice: round(l.unitPrice),
  }));

/** { [key]: message } per bad line; {} when fine. */
export const validateLines = (lines) => {
  const e = {};
  lines.forEach((l) => {
    if (!l.name.trim()) e[l.key] = 'Name the product';
    else if (!(num(l.quantity) >= 1)) e[l.key] = 'Quantity must be at least 1';
    else if (l.unitPrice === '' || num(l.unitPrice) < 0) e[l.key] = 'Enter the price';
  });
  return e;
};

/** Deal lines → order editor rows (Create order). */
export const orderItemsFromDeal = (deal) =>
  (deal?.items || []).map((i, index) => ({
    key: `deal-${i.id || index}`,
    productId: i.productId || null,
    name: i.name,
    brand: deal.brand || '',
    sku: i.sku || '',
    quantity: i.quantity,
    unitPrice: i.unitPrice,
    discount: '',
  }));

/** YYYY-MM-DD for <input type="date"> */
export const toDateInput = (value) => (value ? String(value).slice(0, 10) : '');
