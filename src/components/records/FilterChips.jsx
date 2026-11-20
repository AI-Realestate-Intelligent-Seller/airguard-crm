import { X } from 'lucide-react';

/** "12 results for [chip ×] [chip ×] Clear all" row under list toolbars. */
export default function FilterChips({ chips, total, onClearAll }) {
  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-2.5 text-xs">
      <span className="text-muted">
        <span className="font-semibold text-ink tabular">{total ?? 0}</span> result{total === 1 ? '' : 's'} for
      </span>
      {chips.map((f) => (
        <span key={f.key} className="inline-flex animate-scale-in items-center gap-1 rounded-full bg-navy-900 py-0.5 pr-1 pl-2.5 font-medium text-white">
          {f.label}
          <button type="button" onClick={f.clear} className="cursor-pointer rounded-full p-0.5 hover:bg-navy-700" aria-label={`Remove filter ${f.label}`}>
            <X className="size-3" />
          </button>
        </span>
      ))}
      <button type="button" onClick={onClearAll} className="ml-1 cursor-pointer font-medium text-navy-600 hover:text-ink hover:underline">
        Clear all
      </button>
    </div>
  );
}
