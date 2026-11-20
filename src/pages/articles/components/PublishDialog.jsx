import { useEffect, useState } from 'react';
import { CalendarClock, Globe, Send } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Button, Field, Input, Modal } from '@/components/ui';
import { setArticleStatusAsyncThunk } from '@/redux/pagesSlices/articleSlice';
import { toLocalInput } from '@/utils/format';
import { cn } from '@/utils/cn';
import { articleState } from '../articleUtils';

const tomorrowNine = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d;
};

function Choice({ active, icon: Icon, title, text, onClick }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        'flex w-full cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition-colors',
        active ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500' : 'border-line hover:border-navy-300 hover:bg-mist-50'
      )}
    >
      <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', active ? 'bg-brand-500 text-white' : 'bg-mist-200 text-navy-700')}>
        <Icon className="size-4.5" />
      </span>
      <span>
        <span className="block text-[13.5px] font-semibold text-ink">{title}</span>
        <span className="block text-[12.5px] text-muted">{text}</span>
      </span>
    </button>
  );
}

/**
 * Publish now or schedule for a date. `beforePublish` (optional) runs first — the editor
 * uses it to save pending changes — and returns the article id to publish, or null to stop.
 */
export default function PublishDialog({ open, article, onClose, onPublished, beforePublish }) {
  const dispatch = useDispatch();
  const saving = useSelector((s) => s.articles.loadings.setArticleStatus);
  const scheduled = articleState(article) === 'scheduled';
  const [mode, setMode] = useState('now');
  const [when, setWhen] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(scheduled ? 'schedule' : 'now');
    setWhen(toLocalInput(scheduled ? article.publishedAt : tomorrowNine()));
    setError('');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    let publishedAt;
    if (mode === 'schedule') {
      const d = new Date(when);
      if (!when || Number.isNaN(d.getTime())) return setError('Pick a date and time');
      if (d <= new Date()) return setError('Pick a time in the future');
      publishedAt = d.toISOString();
    } else if (scheduled) {
      publishedAt = new Date().toISOString(); // pull a scheduled article forward
    }
    setBusy(true);
    try {
      const id = beforePublish ? await beforePublish() : article?.id;
      if (!id) return undefined;
      const r = await dispatch(setArticleStatusAsyncThunk({ id, status: 'published', publishedAt }));
      if (!r.error) {
        onPublished?.(r.payload);
        onClose();
      }
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={Send}
      title={scheduled ? 'Change the publish time' : 'Publish article'}
      description={article?.title ? `“${article.title}”` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="accent" icon={mode === 'now' ? Globe : CalendarClock} loading={busy || saving} onClick={submit}>
            {mode === 'now' ? 'Publish now' : scheduled ? 'Update schedule' : 'Schedule'}
          </Button>
        </>
      }
    >
      <div className="space-y-3 p-4" role="radiogroup" aria-label="When to publish">
        <Choice active={mode === 'now'} icon={Globe} title="Publish now" text="It appears on the website within a minute." onClick={() => setMode('now')} />
        <Choice active={mode === 'schedule'} icon={CalendarClock} title="Schedule for later" text="It goes live automatically at the time you pick." onClick={() => setMode('schedule')} />
        {mode === 'schedule' && (
          <Field label="Publish on" error={error} hint="Your local time">
            <Input type="datetime-local" value={when} min={toLocalInput(new Date())} onChange={(e) => setWhen(e.target.value)} />
          </Field>
        )}
      </div>
    </Modal>
  );
}
