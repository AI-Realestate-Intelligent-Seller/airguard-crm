import { CalendarClock, ImageOff } from 'lucide-react';
import { Badge } from '@/components/ui';
import { mediaUrl } from '@/service/constants';
import { cn } from '@/utils/cn';
import { STATE_META, articleState, slugify } from '../articleUtils';

/** Live / Scheduled / Draft / Archived. */
export function ArticleStatus({ article, size = 'md' }) {
  const state = articleState(article);
  const meta = STATE_META[state];
  return (
    <Badge tone={meta.tone} size={size} dot={state !== 'scheduled'}>
      {state === 'scheduled' && <CalendarClock className="size-3" />}
      {meta.label}
    </Badge>
  );
}

/** Cover image with a quiet placeholder. */
export function ArticleCover({ article, src, className, rounded = 'rounded-lg' }) {
  const url = src ?? mediaUrl(article?.coverUrl);
  return url ? (
    <img src={url} alt={article?.coverAlt || ''} className={cn('aspect-[16/9] w-full object-cover', rounded, className)} loading="lazy" />
  ) : (
    <div className={cn('flex aspect-[16/9] w-full items-center justify-center bg-gradient-to-br from-brand-50 to-aqua-50 text-brand-300', rounded, className)}>
      <ImageOff className="size-5" aria-hidden />
    </div>
  );
}

/** How the article shows up in Google results. */
export function SearchPreview({ form }) {
  const title = form.seoTitle || form.title || 'Article title';
  const description = form.seoDescription || form.excerpt || 'The summary is used here unless you write a search description.';
  return (
    <div className="rounded-xl border border-line bg-white p-3.5">
      <p className="truncate text-[12px] text-navy-600">airguardhealth.com › articles › {form.slug || slugify(form.title) || '…'}</p>
      <p className="mt-0.5 line-clamp-1 text-[16px] leading-snug text-[#1a0dab]">{title}</p>
      <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-navy-700">{description}</p>
    </div>
  );
}
