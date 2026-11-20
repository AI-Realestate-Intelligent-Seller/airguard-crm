import { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { MAX_TAGS } from '../articleUtils';

const clean = (t) => t.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40);

/**
 * Chips + text box. Enter or comma adds a tag, Backspace on an empty box removes the last one.
 * suggestions: [{ tag, count }] from GET /articles/tags.
 */
export default function TagInput({ value = [], onChange, suggestions = [], disabled, id, max = MAX_TAGS }) {
  const [text, setText] = useState('');
  const full = value.length >= max;

  const add = (raw) => {
    const tags = raw.split(',').map(clean).filter(Boolean);
    const next = [...value];
    tags.forEach((t) => {
      if (!next.includes(t) && next.length < max) next.push(t);
    });
    if (next.length !== value.length) onChange(next);
    setText('');
  };
  const remove = (tag) => onChange(value.filter((t) => t !== tag));

  const matches = useMemo(() => {
    const q = clean(text);
    return suggestions
      .map((s) => s.tag)
      .filter((t) => !value.includes(t) && (!q || t.includes(q)))
      .slice(0, 8);
  }, [suggestions, value, text]);

  return (
    <div className="space-y-2">
      <div
        className={cn(
          'flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border border-line-strong bg-white px-2 py-1.5 transition-shadow focus-within:border-navy-400 focus-within:shadow-ring',
          disabled && 'bg-mist-100'
        )}
      >
        {value.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1 rounded-md bg-brand-50 py-0.5 pr-1 pl-2 text-xs font-medium text-brand-700 ring-1 ring-brand-200 ring-inset">
            #{tag}
            {!disabled && (
              <button type="button" onClick={() => remove(tag)} className="cursor-pointer rounded p-0.5 hover:bg-brand-100" aria-label={`Remove tag ${tag}`}>
                <X className="size-3" />
              </button>
            )}
          </span>
        ))}
        <input
          id={id}
          value={text}
          disabled={disabled || full}
          onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (text.trim()) add(text);
            } else if (e.key === 'Backspace' && !text && value.length) {
              remove(value[value.length - 1]);
            }
          }}
          onBlur={() => text.trim() && add(text)}
          placeholder={full ? `Up to ${max} tags` : value.length ? 'Add another…' : 'e.g. aerosols, dentistry'}
          className="min-w-[8rem] flex-1 border-0 bg-transparent px-1 py-0.5 text-[13.5px] text-ink outline-none placeholder:text-subtle disabled:cursor-not-allowed"
        />
      </div>
      {!disabled && !full && matches.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Suggested tags">
          {matches.map((t) => (
            <button
              key={t}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(t)}
              className="inline-flex cursor-pointer items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11.5px] text-navy-600 ring-1 ring-line ring-inset hover:bg-mist-100 hover:text-ink"
            >
              <Plus className="size-3" />
              {t}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
