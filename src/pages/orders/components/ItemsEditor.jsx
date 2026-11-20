import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Plus, Trash2 } from 'lucide-react';
import { Button, IconButton, Input, Select } from '@/components/ui';
import { brandDot } from '@/components/records';
import { useOptions } from '@/hooks/useOptions';
import { usePermission } from '@/hooks/usePermission';
import { getProductsAsyncThunk } from '@/redux/pagesSlices/productSlice';
import { cn } from '@/utils/cn';
import { emptyItem, lineTotal, money, num, totalsOf } from '../orderUtils';

const NumberInput = ({ className, ...props }) => <Input type="number" inputMode="decimal" min="0" step="any" className={cn('tabular text-right', className)} {...props} />;

/**
 * Line items with live totals. value: { items, discountTotal, shippingFee, taxTotal }.
 * Lines that have shipped can't be removed (the API enforces it too).
 */
export default function ItemsEditor({ value, onChange, currency, errors = {} }) {
  const dispatch = useDispatch();
  const brands = useOptions('brands');
  const canSeeCatalog = usePermission('products:read');
  const catalog = useSelector((s) => s.products.list);
  const catalogLoaded = useSelector((s) => s.products.loaded);
  const { items } = value;

  useEffect(() => {
    if (canSeeCatalog && !catalogLoaded) dispatch(getProductsAsyncThunk());
  }, [canSeeCatalog, catalogLoaded, dispatch]);

  // archived products can't be picked for new lines, but a line that already uses one keeps it
  const catalogOptions = (selectedId) => [
    { value: '', label: 'Not from the catalog' },
    ...catalog
      .filter((p) => p.status !== 'archived' || p.id === selectedId)
      .map((p) => ({ value: p.id, label: p.name, description: [p.sku, p.price === null ? 'price on request' : money(p.price, p.currency)].join(' · '), dot: brandDot(p.brand?.slug) })),
  ];
  const pick = (key, productId) => {
    const p = catalog.find((x) => x.id === productId);
    if (!p) return setItem(key, { productId: null });
    return setItem(key, { productId: p.id, name: p.name, brand: p.brand?.slug || '', sku: p.sku, ...(p.price !== null && { unitPrice: p.price }) });
  };
  const setItem = (key, patch) => onChange({ ...value, items: items.map((i) => (i.key === key ? { ...i, ...patch } : i)) });
  const remove = (key) => onChange({ ...value, items: items.filter((i) => i.key !== key) });
  const add = () => onChange({ ...value, items: [...items, emptyItem(items.at(-1)?.brand || '')] });
  const { subtotal, total } = totalsOf(items, value);

  return (
    <section className="space-y-3" aria-label="Items">
      <div className="flex items-end justify-between">
        <p className="text-[13px] font-medium text-navy-800">
          Items <span className="text-danger-600" aria-hidden>*</span>
        </p>
        <p className="text-xs text-muted">Prices in {currency}</p>
      </div>

      <ul className="space-y-2.5">
        {items.map((i, index) => (
          <li key={i.key} className={cn('rounded-xl p-3 ring-1', errors[i.key] ? 'ring-danger-300' : 'ring-line')}>
            {canSeeCatalog && catalog.length > 0 && (
              <Select
                className="mb-2.5"
                searchable
                value={i.productId || ''}
                onChange={(v) => pick(i.key, v)}
                aria-label={`Item ${index + 1} catalog product`}
                placeholder="Pick from the catalog…"
                options={catalogOptions(i.productId)}
              />
            )}
            <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_150px]">
              <Input value={i.name} onChange={(e) => setItem(i.key, { name: e.target.value })} placeholder="Product, e.g. AirGuard XP" aria-label={`Item ${index + 1} name`} />
              <Select
                value={i.brand}
                onChange={(v) => setItem(i.key, { brand: v })}
                aria-label={`Item ${index + 1} brand`}
                options={[{ value: '', label: 'No brand' }, ...brands.map((b) => ({ ...b, dot: brandDot(b.value) }))]}
              />
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-[minmax(0,1fr)_80px_120px_110px_auto]">
              <Input value={i.sku} onChange={(e) => setItem(i.key, { sku: e.target.value })} placeholder="SKU (optional)" aria-label={`Item ${index + 1} SKU`} className="col-span-2 sm:col-span-1" />
              <NumberInput value={i.quantity} min="1" step="1" onChange={(e) => setItem(i.key, { quantity: e.target.value })} aria-label={`Item ${index + 1} quantity`} title="Quantity" />
              <NumberInput value={i.unitPrice} onChange={(e) => setItem(i.key, { unitPrice: e.target.value })} placeholder="Unit price" aria-label={`Item ${index + 1} unit price`} title="Unit price" />
              <NumberInput value={i.discount} onChange={(e) => setItem(i.key, { discount: e.target.value })} placeholder="Discount" aria-label={`Item ${index + 1} discount`} title="Discount on this line" />
              <div className="col-span-2 flex items-center justify-end gap-2 sm:col-span-1">
                <span className="text-[13.5px] font-semibold whitespace-nowrap text-ink tabular" aria-label={`Item ${index + 1} total`}>
                  {money(lineTotal(i), currency)}
                </span>
                <IconButton icon={Trash2} size="xs" label={i.shipped ? `${i.name || 'Item'} has shipped` : `Remove item ${index + 1}`} onClick={() => remove(i.key)} disabled={!!i.shipped || items.length === 1} />
              </div>
            </div>
            {(errors[i.key] || i.shipped > 0) && (
              <p className={cn('mt-2 text-xs', errors[i.key] ? 'font-medium text-danger-700' : 'text-muted')}>{errors[i.key] || `${i.shipped} of ${num(i.quantity)} shipped`}</p>
            )}
          </li>
        ))}
      </ul>
      {errors.items && <p className="text-xs font-medium text-danger-700">{errors.items}</p>}
      <Button size="sm" variant="secondary" icon={Plus} onClick={add}>
        Add item
      </Button>

      <dl className="ml-auto max-w-sm space-y-2 rounded-xl bg-mist-50 p-4 text-[13.5px] ring-1 ring-line">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-muted">Subtotal</dt>
          <dd className="font-medium text-ink tabular">{money(subtotal, currency)}</dd>
        </div>
        {[
          ['discountTotal', 'Order discount'],
          ['shippingFee', 'Shipping'],
          ['taxTotal', 'Tax'],
        ].map(([k, label]) => (
          <div key={k} className="flex items-center justify-between gap-4">
            <dt className="text-muted">{label}</dt>
            <dd className="w-32">
              <NumberInput size="sm" value={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.value })} placeholder="0" aria-label={label} className="h-8" />
            </dd>
          </div>
        ))}
        <div className="flex items-center justify-between gap-4 border-t border-line pt-2">
          <dt className="font-semibold text-ink">Total</dt>
          <dd className="font-display text-[17px] font-semibold text-ink tabular" data-testid="order-total">
            {money(total, currency)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
