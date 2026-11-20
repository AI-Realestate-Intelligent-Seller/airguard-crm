import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/utils/cn';
import { IconButton } from './Button';
import Select from './Select';

/** 1 … 4 5 [6] 7 8 … 20 */
export const pageWindow = (page, totalPages, siblings = 1) => {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const start = Math.max(2, page - siblings);
  const end = Math.min(totalPages - 1, page + siblings);
  const pages = [1];
  if (start > 2) pages.push('…');
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < totalPages - 1) pages.push('…');
  pages.push(totalPages);
  return pages;
};

export default function Pagination({ page, limit, totalPages, totalResults, onPageChange, onLimitChange, pageSizes = [10, 25, 50] }) {
  if (!totalResults) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, totalResults);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px] text-muted">
      <div className="flex items-center gap-3">
        <span className="tabular">
          <span className="font-medium text-ink">{from}</span>–<span className="font-medium text-ink">{to}</span> of{' '}
          <span className="font-medium text-ink">{totalResults}</span>
        </span>
        {onLimitChange && (
          <div className="hidden items-center gap-2 sm:flex">
            <span className="text-subtle">·</span>
            <Select
              size="sm"
              className="w-[112px]"
              aria-label="Rows per page"
              value={limit}
              onChange={onLimitChange}
              options={pageSizes.map((n) => ({ value: n, label: `${n} / page` }))}
            />
          </div>
        )}
      </div>
      {totalPages > 1 && (
        <nav className="flex items-center gap-1" aria-label="Pagination">
          <IconButton icon={ChevronLeft} label="Previous page" size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPageChange(page - 1)} />
          {pageWindow(page, totalPages).map((p, i) =>
            p === '…' ? (
              <span key={`gap-${i}`} className="px-1 text-subtle">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                aria-current={p === page ? 'page' : undefined}
                className={cn(
                  'hidden h-8 min-w-8 cursor-pointer rounded-lg px-2 text-[13px] font-medium tabular transition-colors sm:inline-block',
                  p === page ? 'bg-navy-900 text-white' : 'text-navy-700 hover:bg-mist-200'
                )}
              >
                {p}
              </button>
            )
          )}
          <IconButton icon={ChevronRight} label="Next page" size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} />
        </nav>
      )}
    </div>
  );
}
