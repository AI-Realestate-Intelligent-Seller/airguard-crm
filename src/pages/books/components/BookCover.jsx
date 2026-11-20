import { BookOpen } from 'lucide-react';
import { mediaUrl } from '@/service/constants';
import { cn } from '@/utils/cn';

/** Book with a visible spine (spine color comes from the book), like the website's shelf. */
export default function BookCover({ book, className, src }) {
  const url = src || mediaUrl(book?.coverUrl);
  const spine = book?.spineColor || '#253149';
  return (
    <div className={cn('relative aspect-[2/3] w-full', className)}>
      <div className="absolute inset-y-[3%] left-0 w-[7%] rounded-l-[3px]" style={{ background: `linear-gradient(90deg, ${spine}, color-mix(in srgb, ${spine} 70%, white))` }} />
      <div className="absolute inset-y-0 right-0 left-[5%] overflow-hidden rounded-r-md rounded-l-[2px] bg-mist-200 shadow-[0_10px_24px_-10px_rgb(23_34_54/0.45),0_2px_6px_rgb(23_34_54/0.12)] ring-1 ring-black/5">
        {url ? (
          <img src={url} alt={book?.title ? `Cover of ${book.title}` : 'Book cover'} className="size-full object-cover" loading="lazy" />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 p-3 text-center" style={{ background: `linear-gradient(160deg, ${spine}, color-mix(in srgb, ${spine} 55%, black))` }}>
            <BookOpen className="size-6 text-white/60" />
            <span className="line-clamp-3 font-display text-[13px] leading-tight font-semibold text-white">{book?.title || 'Untitled'}</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/20 to-transparent" />
      </div>
    </div>
  );
}
