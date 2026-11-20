import { useState } from 'react';
import { AlarmClock, X } from 'lucide-react';
import { Button, IconButton, Input, Select } from '@/components/ui';
import { formatSlot, relativeTime, toLocalInput } from '@/utils/format';
import { cn } from '@/utils/cn';

/** 9:00 local time, `days` from today (skips to Monday from a weekend). */
export const morningIn = (days, now = new Date()) => {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  if (d.getDay() === 6) d.setDate(d.getDate() + 2);
  if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d;
};

export const FOLLOW_UP_PRESETS = [
  { value: '1', label: 'Tomorrow morning', date: () => morningIn(1) },
  { value: '3', label: 'In 3 days', date: () => morningIn(3) },
  { value: '7', label: 'Next week', date: () => morningIn(7) },
  { value: '14', label: 'In 2 weeks', date: () => morningIn(14) },
];

export const isOverdue = (value) => !!value && new Date(value) <= new Date();

/** "Due in 2 days" / "Overdue · 3 hours ago" badge-like text. */
export function FollowUpText({ value, className }) {
  if (!value) return <span className={cn('text-subtle', className)}>—</span>;
  const overdue = isOverdue(value);
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap tabular', overdue ? 'font-semibold text-danger-700' : 'text-navy-700', className)} title={formatSlot(value)}>
      <AlarmClock className="size-3.5 shrink-0" />
      {overdue ? `Overdue · ${relativeTime(value)}` : relativeTime(value)}
    </span>
  );
}

/** Sidebar control: shows the follow-up, quick presets, custom date, clear. onChange(iso | null). */
export function FollowUpPicker({ value, onChange, disabled }) {
  const [custom, setCustom] = useState(false);
  const [draft, setDraft] = useState('');

  if (custom) {
    return (
      <div className="flex items-center gap-2">
        <Input type="datetime-local" value={draft} min={toLocalInput(new Date())} onChange={(e) => setDraft(e.target.value)} className="h-8 text-[13px]" aria-label="Follow-up date" />
        <Button
          size="sm"
          onClick={() => {
            if (draft) onChange(new Date(draft).toISOString());
            setCustom(false);
          }}
          disabled={!draft}
        >
          Set
        </Button>
        <IconButton icon={X} label="Cancel" size="sm" onClick={() => setCustom(false)} />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {value && (
        <div className={cn('flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px]', isOverdue(value) ? 'bg-danger-50 ring-1 ring-danger-200' : 'bg-mist-100')}>
          <span className="min-w-0">
            <FollowUpText value={value} />
            <span className="block text-[11.5px] text-muted">{formatSlot(value)}</span>
          </span>
          {!disabled && <IconButton icon={X} label="Clear follow-up" size="xs" onClick={() => onChange(null)} />}
        </div>
      )}
      {!disabled && (
        <Select
          size="sm"
          aria-label="Set follow-up"
          value=""
          placeholder={value ? 'Change follow-up…' : 'Set a follow-up…'}
          onChange={(v) => {
            if (v === 'custom') {
              setDraft(toLocalInput(value || morningIn(1)));
              setCustom(true);
            } else if (v) onChange(FOLLOW_UP_PRESETS.find((p) => p.value === v).date().toISOString());
          }}
          options={[...FOLLOW_UP_PRESETS.map(({ value: v, label }) => ({ value: v, label })), { value: 'custom', label: 'Pick a date…' }]}
        />
      )}
    </div>
  );
}
