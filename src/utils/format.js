export const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

export const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export const formatTime = (value) => (value ? new Date(value).toLocaleTimeString(undefined, { timeStyle: 'short' }) : '—');

const UNITS = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];
const rtf = typeof Intl !== 'undefined' ? new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }) : null;

/** "just now", "5 minutes ago", "yesterday", "3 weeks ago" */
export const relativeTime = (value, now = Date.now()) => {
  if (!value) return 'Never';
  const seconds = Math.round((new Date(value).getTime() - now) / 1000);
  if (Math.abs(seconds) < 45) return 'just now';
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size || unit === 'minute') {
      return rtf.format(Math.round(seconds / size), unit);
    }
  }
  return 'just now';
};

/** Group key for activity feeds: "Today", "Yesterday" or a date */
export const dayLabel = (value, now = new Date()) => {
  const d = new Date(value);
  const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(d)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
};

export const initials = (user) =>
  [user?.firstName, user?.lastName]
    .filter(Boolean)
    .map((s) => s[0])
    .join('')
    .toUpperCase() || (user?.email?.[0] ?? '?').toUpperCase();

export const fullName = (user) => [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'Unknown';

export const pluralize = (count, word, plural = `${word}s`) => `${count} ${count === 1 ? word : plural}`;

/** Online = seen in the last 5 minutes */
export const isOnline = (lastActiveAt, now = Date.now()) => !!lastActiveAt && now - new Date(lastActiveAt).getTime() < 5 * 60 * 1000;

/** Presence for a user record: deactivated accounts are never shown as online. */
export const isUserOnline = (user, now = Date.now()) => !!user?.isActive && isOnline(user.lastActiveAt, now);

/** "Tue, 12 Nov · 3:30 PM" */
export const formatSlot = (value) =>
  value ? new Date(value).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—';

/** Value for <input type="datetime-local"> in the user's timezone. */
export const toLocalInput = (value) => {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** "45 min", "1 h 30 min" */
export const formatDuration = (minutes) => {
  if (!minutes) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ');
};

/** Minutes → "12 min", "3.5 h", "2 d" */
export const formatResponseTime = (minutes) => {
  if (minutes === null || minutes === undefined) return '—';
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 48 * 60) return `${Math.round((minutes / 60) * 10) / 10} h`;
  return `${Math.round(minutes / 1440)} d`;
};

export const formatMoney = (amount, currency = 'USD') =>
  amount === null || amount === undefined ? '—' : new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);

export const isSameDay = (a, b) => {
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
};
