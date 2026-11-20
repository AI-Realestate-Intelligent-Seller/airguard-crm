import { useState } from 'react';
import { X } from 'lucide-react';
import { isEmail } from '@/utils/validation';
import { cn } from '@/utils/cn';

/** Split pasted / typed text ("a@x.com, Bob <b@y.com>; c@z.com") into addresses. */
const split = (text) =>
  String(text)
    .split(/[\s,;]+/)
    .map((p) => p.replace(/^.*</, '').replace(/>.*$/, '').trim().toLowerCase())
    .filter(Boolean);

/**
 * Email addresses as chips (Cc / Bcc). Enter, comma, space, Tab or leaving the field adds what was
 * typed; pasting a list adds all of it; Backspace on an empty field removes the last one.
 * Invalid text stays in the box with an error so nothing is silently dropped.
 */
export default function EmailListInput({ value = [], onChange, label, placeholder = 'name@example.com', exclude = [], max = 20, id, autoFocus }) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const blocked = new Set(exclude.filter(Boolean).map((e) => e.toLowerCase()));

  const commit = (text = draft) => {
    const parts = split(text);
    if (!parts.length) return true;
    const bad = parts.filter((p) => !isEmail(p));
    const good = parts.filter((p) => isEmail(p) && !blocked.has(p) && !value.includes(p));
    const next = [...value, ...good].slice(0, max);
    if (next.length !== value.length) onChange(next);
    if (bad.length) {
      setDraft(bad.join(', '));
      setError(`Not an email address: ${bad.join(', ')}`);
      return false;
    }
    setDraft('');
    setError(parts.some((p) => blocked.has(p)) ? 'The customer already gets this reply' : '');
    return true;
  };

  return (
    <div className="space-y-1">
      <div
        className={cn(
          'flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border bg-white px-2 py-1 transition-shadow focus-within:border-navy-400 focus-within:shadow-ring',
          error ? 'border-danger-500' : 'border-line-strong'
        )}
      >
        <label htmlFor={id} className="pr-1 text-xs font-semibold text-navy-500">
          {label}
        </label>
        {value.map((email) => (
          <span key={email} className="inline-flex max-w-full items-center gap-1 rounded-md bg-mist-100 py-0.5 pr-1 pl-2 text-[12.5px] text-ink ring-1 ring-line">
            <span className="truncate">{email}</span>
            <button type="button" onClick={() => onChange(value.filter((e) => e !== email))} className="cursor-pointer rounded p-0.5 text-subtle hover:bg-mist-200 hover:text-ink" aria-label={`Remove ${email}`}>
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          autoFocus={autoFocus}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (error) setError('');
          }}
          onKeyDown={(e) => {
            if (['Enter', ',', ';', ' ', 'Tab'].includes(e.key) && draft.trim()) {
              // Tab moves on when the address was fine; the other keys always stay in the field
              const ok = commit();
              if (e.key !== 'Tab' || !ok) e.preventDefault();
            } else if (e.key === 'Backspace' && !draft && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={() => commit()}
          onPaste={(e) => {
            const text = e.clipboardData?.getData('text');
            if (text && /[\s,;]/.test(text.trim())) {
              e.preventDefault();
              commit(`${draft} ${text}`);
            }
          }}
          placeholder={value.length ? '' : placeholder}
          aria-label={`${label} recipients`}
          aria-invalid={!!error || undefined}
          className="min-w-40 flex-1 border-0 bg-transparent py-1 text-[13px] text-ink outline-none placeholder:text-subtle"
        />
      </div>
      {error && <p className="text-xs font-medium text-danger-700">{error}</p>}
    </div>
  );
}
