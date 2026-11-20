/**
 * Color helpers shared by avatars, role badges and charts.
 * Role colors are stored on the role (backend config/roles.js roleColors).
 */
export const roleColorClasses = {
  // 'coral' is a stored role color (backend roleColors); it renders in the aqua accent
  coral: { dot: 'bg-aqua-500', badge: 'bg-aqua-50 text-aqua-800 ring-aqua-200', soft: 'bg-aqua-50', text: 'text-aqua-700', bar: 'bg-aqua-500' },
  navy: { dot: 'bg-navy-700', badge: 'bg-navy-50 text-navy-800 ring-navy-200', soft: 'bg-navy-50', text: 'text-navy-700', bar: 'bg-navy-700' },
  emerald: { dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-800 ring-emerald-200', soft: 'bg-emerald-50', text: 'text-emerald-700', bar: 'bg-emerald-500' },
  sky: { dot: 'bg-sky-500', badge: 'bg-sky-50 text-sky-800 ring-sky-200', soft: 'bg-sky-50', text: 'text-sky-700', bar: 'bg-sky-500' },
  violet: { dot: 'bg-violet-500', badge: 'bg-violet-50 text-violet-800 ring-violet-200', soft: 'bg-violet-50', text: 'text-violet-700', bar: 'bg-violet-500' },
  amber: { dot: 'bg-amber-500', badge: 'bg-amber-50 text-amber-800 ring-amber-200', soft: 'bg-amber-50', text: 'text-amber-700', bar: 'bg-amber-500' },
  rose: { dot: 'bg-rose-500', badge: 'bg-rose-50 text-rose-800 ring-rose-200', soft: 'bg-rose-50', text: 'text-rose-700', bar: 'bg-rose-500' },
  slate: { dot: 'bg-slate-500', badge: 'bg-slate-100 text-slate-700 ring-slate-200', soft: 'bg-slate-100', text: 'text-slate-700', bar: 'bg-slate-500' },
};

export const roleColor = (color) => roleColorClasses[color] || roleColorClasses.slate;

const AVATAR_TONES = [
  'bg-navy-800 text-mist-100',
  'bg-aqua-500 text-navy-950',
  'bg-mist-300 text-navy-900',
  'bg-navy-200 text-navy-900',
  'bg-emerald-200 text-emerald-950',
  'bg-amber-200 text-amber-950',
  'bg-sky-200 text-sky-950',
  'bg-violet-200 text-violet-950',
];

/** Stable avatar color from any string (id/email/name) */
export const avatarTone = (seed = '') => {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
};
