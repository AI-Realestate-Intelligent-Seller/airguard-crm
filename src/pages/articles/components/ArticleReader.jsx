import { Clock } from 'lucide-react';
import { cn } from '@/utils/cn';
import { ArticleCover } from './ArticleBits';
import Markdown from './Markdown';

/**
 * The article as readers see it: cover, category, title, summary, body and tags.
 * Shared by the article page and the editor's preview.
 */
export default function ArticleReader({ article, coverSrc, category, dateLabel, readingMinutes, empty, onTagClick, compact = false }) {
  const hasCover = coverSrc !== undefined ? !!coverSrc : !!article.coverId;
  return (
    <>
      {hasCover && <ArticleCover article={article} src={coverSrc} rounded="rounded-none" />}
      <div className={cn('mx-auto max-w-[720px] py-8', compact ? 'px-5' : 'px-6 sm:px-10')}>
        {category && <p className="text-[11.5px] font-semibold tracking-[0.12em] text-aqua-700 uppercase">{category}</p>}
        <h1 className={cn('mt-2 font-article leading-tight font-semibold text-balance', compact ? 'text-[26px]' : 'text-[34px]')}>{article.title || <span className="text-subtle">Untitled article</span>}</h1>
        {article.excerpt && <p className="mt-3 font-article text-[18px] leading-relaxed text-navy-600">{article.excerpt}</p>}
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-line py-3 text-[13px] text-muted">
          {dateLabel && <span>{dateLabel}</span>}
          {readingMinutes > 0 && (
            <span className="flex items-center gap-1">
              <Clock className="size-3.5" /> {readingMinutes} min read
            </span>
          )}
        </div>
        <div className="mt-7">{article.content?.trim() ? <Markdown source={article.content} /> : empty}</div>
        {article.tags?.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-1.5 border-t border-line pt-5">
            {article.tags.map((t) =>
              onTagClick ? (
                <button
                  key={t}
                  type="button"
                  onClick={() => onTagClick(t)}
                  className="cursor-pointer rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 ring-1 ring-brand-200 ring-inset hover:bg-brand-100"
                >
                  #{t}
                </button>
              ) : (
                <span key={t} className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 ring-1 ring-brand-200 ring-inset">
                  #{t}
                </span>
              )
            )}
          </div>
        )}
      </div>
    </>
  );
}
