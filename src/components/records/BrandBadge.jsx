import { cn } from '@/utils/cn';
import { useOptions } from '@/hooks/useOptions';

/** Accent colors match the marketing site's product menu. */
export const brandColors = {
  airguard: { dot: 'bg-[#5b8ee6]', soft: 'bg-[#eaf1fd] text-[#24467f] ring-[#c9daf8]' },
  'king-hydrogen': { dot: 'bg-[#1ea8e8]', soft: 'bg-[#e6f6fd] text-[#0d5a80] ring-[#bfe6f8]' },
  'arcane-herb': { dot: 'bg-[#4f9e68]', soft: 'bg-[#ebf6ee] text-[#2a5c39] ring-[#c8e6d1]' },
};

export default function BrandBadge({ value, product, size = 'md', className }) {
  const brands = useOptions('brands');
  if (!value) return <span className="text-subtle">—</span>;
  const label = brands.find((b) => b.value === value)?.label || value;
  const c = brandColors[value] || { dot: 'bg-navy-400', soft: 'bg-navy-50 text-navy-700 ring-navy-200' };
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5 rounded-full font-medium ring-1 ring-inset', size === 'sm' ? 'px-1.5 py-px text-[11px]' : 'px-2 py-0.5 text-xs', c.soft, className)}>
      <span className={cn('size-1.5 shrink-0 rounded-full', c.dot)} />
      <span className="truncate">{product ? `${label} · ${product}` : label}</span>
    </span>
  );
}

export const brandDot = (value) => brandColors[value]?.dot || 'bg-navy-400';
