import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Plus, Trash2 } from 'lucide-react';
import { Button, IconButton, Input, Select } from '@/components/ui';
import { brandDot } from '@/components/records';
import { usePermission } from '@/hooks/usePermission';
import { getProductsAsyncThunk } from '@/redux/pagesSlices/productSlice';
import { cn } from '@/utils/cn';
import { emptyLine, lineTotal, linesValue, money } from '../salesUtils';

const NumberInput = ({ className, ...props }) => <Input type="number" inputMode="decimal" min="0" step="any" className={cn('tabular text-right', className)} {...props} />;

/**
 * Products on a deal: pick from the catalog (fills name, SKU and price) or type a line.
 * The deal's value is the sum of the lines. `brand` puts that brand's products first.
 */
export default function DealProducts({ value, onChange, brand, currency = 'USD', errors = {}, disabled }) {
  const dispatch = useDispatch();
  const canSeeCatalog = usePermission('products:read');
  const catalog = useSelector((s) => s.products.list);
  const loaded = useSelector((s) => s.products.loaded);

  useEffect(() => {
    if (canSeeCatalog && !loaded) dispatch(getProductsAsyncThunk());
  }, [canSeeCatalog, loaded, dispatch]);

  const options = (selectedId) => [
    { value: '', label: 'Not from the catalog' },
    ...[...catalog]
      .filter((p) => p.status !== 'archived' || p.id === selectedId)
      .sort((a, b) => Number(b.brand?.slug === brand) - Number(a.brand?.slug === brand))
      .map((p) => ({ value: p.id, label: p.name, description: [p.sku, p.price === null ? 'price on request' : money(p.price, p.currency)].join(' · '), dot: brandDot(p.brand?.slug) })),
  ];
  const set = (key, patch) => onChange(value.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const pick = (key, productId) => {
    const p = catalog.find((x) => x.id === productId);
    if (!p) return set(key, { productId: null });
    return set(key, { productId: p.id, name: p.name, sku: p.sku, ...(p.price !== null && { unitPrice: p.price }) });
  };

  return (
    <div className="space-y-3">
      {value.length > 0 && (
        <ul className="space-y-2.5" aria-label="Deal products">
          {value.map((l, index) => (
            <li key={l.key} className={cn('rounded-xl p-3 ring-1', errors[l.key] ? 'ring-danger-300' : 'ring-line')}>
              {canSeeCatalog && catalog.length > 0 && !disabled && (
                <Select className="mb-2.5" searchable value={l.productId || ''} onChange={(v) => pick(l.key, v)} aria-label={`Product ${index + 1} from the catalog`} placeholder="Pick from the catalog…" options={options(l.productId)} />
              )}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[minmax(0,1fr)_80px_120px_auto]">
                <Input value={l.name} onChange={(e) => set(l.key, { name: e.target.value })} placeholder="Product, e.g. AirGuard XP" aria-label={`Product ${index + 1} name`} className="col-span-2 sm:col-span-1" disabled={disabled} />
                <NumberInput value={l.quantity} min="1" step="1" onChange={(e) => set(l.key, { quantity: e.target.value })} aria-label={`Product ${index + 1} quantity`} title="Quantity" disabled={disabled} />
                <NumberInput value={l.unitPrice} onChange={(e) => set(l.key, { unitPrice: e.target.value })} placeholder="Price" aria-label={`Product ${index + 1} price`} title="Unit price" disabled={disabled} />
                <div className="col-span-2 flex items-center justify-end gap-2 sm:col-span-1">
                  <span className="text-[13.5px] font-semibold whitespace-nowrap text-ink tabular">{money(lineTotal(l), currency)}</span>
                  {!disabled && <IconButton icon={Trash2} size="xs" label={`Remove product ${index + 1}`} onClick={() => onChange(value.filter((x) => x.key !== l.key))} />}
                </div>
              </div>
              {errors[l.key] && <p className="mt-2 text-xs font-medium text-danger-700">{errors[l.key]}</p>}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {!disabled ? (
          <Button size="sm" variant="secondary" icon={Plus} onClick={() => onChange([...value, emptyLine()])} disabled={value.length >= 100}>
            Add product
          </Button>
        ) : (
          <span />
        )}
        {value.length > 0 && (
          <p className="text-[13px] text-muted">
            Deal value <span className="ml-1 font-display text-[16px] font-semibold text-ink tabular" data-testid="deal-value">{money(linesValue(value), currency)}</span>
          </p>
        )}
      </div>
    </div>
  );
}
