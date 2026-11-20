import { useState } from 'react';
import { Eye, FileText, Monitor, Smartphone } from 'lucide-react';
import { Button, EmptyState, Modal, SegmentedControl } from '@/components/ui';
import { useOptions, optionLabel } from '@/hooks/useOptions';
import { mediaUrl } from '@/service/constants';
import { formatDate } from '@/utils/format';
import { cn } from '@/utils/cn';
import { measure } from '../articleUtils';
import ArticleReader from './ArticleReader';

/** Full-page preview of the unsaved form, as readers will see it. */
export default function ArticlePreviewDialog({ open, onClose, form, publishedAt, footer }) {
  const [device, setDevice] = useState('desktop');
  const categories = useOptions('articleCategories');
  const { readingMinutes } = measure(form.content);
  const phone = device === 'phone';

  return (
    <Modal open={open} onClose={onClose} size="xl" icon={Eye} title="Preview" description="How the article will look on the website, including unsaved changes." className="sm:max-w-5xl" footer={footer ?? <Button variant="secondary" onClick={onClose}>Back to editing</Button>}>
      <div className="sticky top-0 z-10 flex justify-center border-y border-line bg-surface-muted px-4 py-2">
        <SegmentedControl
          size="sm"
          aria-label="Preview size"
          value={device}
          onChange={setDevice}
          items={[
            { value: 'desktop', label: <span className="inline-flex items-center gap-1.5"><Monitor className="size-3.5" /> Desktop</span> },
            { value: 'phone', label: <span className="inline-flex items-center gap-1.5"><Smartphone className="size-3.5" /> Phone</span> },
          ]}
        />
      </div>
      <div className={cn('bg-canvas', phone ? 'px-4 py-6' : 'p-0 sm:p-6')}>
        <article className={cn('mx-auto overflow-hidden bg-white ring-1 ring-line', phone ? 'max-w-[390px] rounded-[28px] shadow-pop' : 'rounded-xl')} data-testid="article-preview">
          <ArticleReader
            article={form}
            coverSrc={mediaUrl(form.coverUrl) || null}
            category={optionLabel(categories, form.category)}
            dateLabel={formatDate(publishedAt || new Date())}
            readingMinutes={readingMinutes}
            compact={phone}
            empty={<EmptyState icon={FileText} title="No content yet" description="Write something in the editor to see it here." compact />}
          />
        </article>
      </div>
    </Modal>
  );
}
