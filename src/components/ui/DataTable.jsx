import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/utils/cn';
import Skeleton from './Skeleton';
import Checkbox from './Checkbox';

/**
 * columns: [{ key, header, cell: (row) => node, sortable?, align?: 'right', className?, headerClassName? }]
 * sort: "field:asc" | "field:desc"  (same format as the API's sortBy)
 * selection (multi-select): { selected: [rowKey…], onChange: (keys) => void, label?: (row) => string }
 *   adds a checkbox column; the header box selects / clears every row shown.
 */
export default function DataTable({ columns: baseColumns, rows, rowKey = 'id', loading, sort, onSortChange, onRowClick, empty, skeletonRows = 6, className, rowClassName, selection }) {
  const [sortField, sortDir] = (sort || '').split(':');
  const keys = (rows || []).map((r) => r[rowKey]);
  const picked = new Set(selection?.selected || []);
  const shownPicked = keys.filter((k) => picked.has(k)).length;
  const columns = selection
    ? [
        {
          key: '__select',
          className: 'w-10',
          headerClassName: 'w-10',
          header: (
            <Checkbox
              aria-label={shownPicked === keys.length && keys.length ? 'Clear the selection' : 'Select every row shown'}
              checked={!!keys.length && shownPicked === keys.length}
              indeterminate={shownPicked > 0 && shownPicked < keys.length}
              disabled={!keys.length}
              onChange={(on) => selection.onChange(on ? [...new Set([...picked, ...keys])] : [...picked].filter((k) => !keys.includes(k)))}
            />
          ),
          cell: (row) => (
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
            <span onClick={(e) => e.stopPropagation()} className="flex">
              <Checkbox
                aria-label={`Select ${selection.label?.(row) || 'row'}`}
                checked={picked.has(row[rowKey])}
                onChange={(on) => selection.onChange(on ? [...picked, row[rowKey]] : [...picked].filter((k) => k !== row[rowKey]))}
              />
            </span>
          ),
        },
        ...baseColumns,
      ]
    : baseColumns;

  const toggleSort = (key) => {
    if (!onSortChange) return;
    if (sortField !== key) onSortChange(`${key}:asc`);
    else onSortChange(`${key}:${sortDir === 'asc' ? 'desc' : 'asc'}`);
  };

  const showSkeleton = loading && !rows?.length;

  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="w-full min-w-[720px] border-separate border-spacing-0 text-left">
        <thead>
          <tr>
            {columns.map((col) => {
              const active = sortField === col.key;
              const SortIcon = !active ? ChevronsUpDown : sortDir === 'asc' ? ArrowUp : ArrowDown;
              return (
                <th
                  key={col.key}
                  scope="col"
                  aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
                  className={cn(
                    'sticky top-0 z-[1] border-b border-line bg-surface-muted px-4 py-2.5 text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase first:pl-5 last:pr-5',
                    col.align === 'right' && 'text-right',
                    col.headerClassName
                  )}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className={cn('group inline-flex cursor-pointer items-center gap-1 uppercase hover:text-ink', active && 'text-ink')}
                    >
                      {col.header}
                      <SortIcon className={cn('size-3.5', !active && 'opacity-0 group-hover:opacity-60')} />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className={cn(loading && rows?.length && 'opacity-60 transition-opacity')}>
          {showSkeleton &&
            Array.from({ length: skeletonRows }).map((_, i) => (
              <tr key={`sk-${i}`}>
                {columns.map((col, j) => (
                  <td key={col.key} className="border-b border-line px-4 py-3.5 first:pl-5 last:pr-5">
                    {j === 0 ? (
                      <div className="flex items-center gap-3">
                        <Skeleton className="size-9 rounded-full" />
                        <div className="flex-1 space-y-1.5">
                          <Skeleton className="h-3.5 w-32" />
                          <Skeleton className="h-3 w-44" />
                        </div>
                      </div>
                    ) : (
                      <Skeleton className="h-3.5 w-20" />
                    )}
                  </td>
                ))}
              </tr>
            ))}

          {!loading && !rows?.length && (
            <tr>
              <td colSpan={columns.length}>{empty}</td>
            </tr>
          )}

          {rows?.map((row) => (
            <tr
              key={row[rowKey]}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={onRowClick ? (e) => e.key === 'Enter' && e.target === e.currentTarget && onRowClick(row) : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              aria-selected={selection ? picked.has(row[rowKey]) : undefined}
              className={cn('group transition-colors', onRowClick && 'cursor-pointer hover:bg-mist-100 focus-visible:bg-mist-100 focus-visible:outline-none', selection && picked.has(row[rowKey]) && 'bg-brand-50/60', rowClassName?.(row))}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn('border-b border-line px-4 py-3 align-middle text-[13.5px] first:pl-5 last:pr-5 group-last:border-b-0', col.align === 'right' && 'text-right', col.className)}
                >
                  {col.cell ? col.cell(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
