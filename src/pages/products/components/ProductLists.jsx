import { useId } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button, IconButton, Input, Textarea } from '@/components/ui';
import { rowKey } from '../productUtils';

/** Up / down / remove buttons shared by both list editors. */
function RowActions({ index, count, onMove, onRemove, label }) {
  return (
    <span className="flex shrink-0 items-center gap-0.5">
      <IconButton icon={ArrowUp} size="xs" label={`Move ${label} up`} onClick={() => onMove(index, index - 1)} disabled={index === 0} />
      <IconButton icon={ArrowDown} size="xs" label={`Move ${label} down`} onClick={() => onMove(index, index + 1)} disabled={index === count - 1} />
      <IconButton icon={Trash2} size="xs" label={`Remove ${label}`} onClick={onRemove} className="text-danger-700" />
    </span>
  );
}

const moveIn = (list, from, to) => {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

/** Key features, one line each, in display order. value: [{ key, label }] */
export function FeatureList({ value, onChange, disabled }) {
  const set = (key, label) => onChange(value.map((r) => (r.key === key ? { ...r, label } : r)));
  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <ol className="space-y-2">
          {value.map((row, index) => (
            <li key={row.key} className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
              <Input value={row.label} onChange={(e) => set(row.key, e.target.value)} maxLength={300} placeholder="e.g. Integrated HD camera" aria-label={`Feature ${index + 1}`} disabled={disabled} />
              {!disabled && <RowActions index={index} count={value.length} label={`feature ${index + 1}`} onMove={(a, b) => onChange(moveIn(value, a, b))} onRemove={() => onChange(value.filter((r) => r.key !== row.key))} />}
            </li>
          ))}
        </ol>
      )}
      {!disabled && (
        <Button size="sm" variant="secondary" icon={Plus} onClick={() => onChange([...value, { key: rowKey(), label: '' }])} disabled={value.length >= 50}>
          Add feature
        </Button>
      )}
    </div>
  );
}

/**
 * Specifications as label → value rows. `suggestions` are the labels the Phase 1 documents use
 * for this brand (offered in a datalist so the same spec is named the same everywhere).
 * value: [{ key, label, value }]
 */
export function SpecsEditor({ value, onChange, disabled, suggestions = [] }) {
  const listId = useId();
  const set = (key, patch) => onChange(value.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const used = new Set(value.map((r) => r.label.trim()));
  const unused = suggestions.filter((s) => !used.has(s));
  return (
    <div className="space-y-2">
      <datalist id={listId}>
        {unused.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      {value.length > 0 && (
        <ul className="space-y-2">
          {value.map((row, index) => (
            <li key={row.key} className="grid items-start gap-2 sm:grid-cols-[180px_minmax(0,1fr)_auto]">
              <Input value={row.label} onChange={(e) => set(row.key, { label: e.target.value })} list={listId} maxLength={80} placeholder="Label, e.g. Dimensions" aria-label={`Specification ${index + 1} label`} disabled={disabled} className="font-medium" />
              <Textarea rows={1} value={row.value} onChange={(e) => set(row.key, { value: e.target.value })} maxLength={1000} placeholder="Value, e.g. 26.66 × 15.87 × 7 in" aria-label={`Specification ${index + 1} value`} disabled={disabled} className="min-h-10" />
              {!disabled && <RowActions index={index} count={value.length} label={`specification ${index + 1}`} onMove={(a, b) => onChange(moveIn(value, a, b))} onRemove={() => onChange(value.filter((r) => r.key !== row.key))} />}
            </li>
          ))}
        </ul>
      )}
      {!disabled && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" icon={Plus} onClick={() => onChange([...value, { key: rowKey(), label: '', value: '' }])} disabled={value.length >= 60}>
            Add specification
          </Button>
          {unused.length > 0 && (
            <span className="text-xs text-muted">
              Labels used in the documents:{' '}
              {unused.slice(0, 6).map((s, i) => (
                <button
                  key={s}
                  type="button"
                  className="cursor-pointer font-medium text-brand-600 hover:underline"
                  onClick={() => onChange([...value, { key: rowKey(), label: s, value: '' }])}
                >
                  {s}
                  {i < Math.min(unused.length, 6) - 1 ? ', ' : ''}
                </button>
              ))}
              {unused.length > 6 && ` +${unused.length - 6} more in the label list`}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
