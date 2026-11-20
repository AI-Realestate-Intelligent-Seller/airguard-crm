import { useState } from 'react';
import { cn } from '@/utils/cn';
import { mediaUrl } from '@/service/constants';
import { avatarTone } from '@/utils/colors';
import { initials } from '@/utils/format';

const sizes = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-xs',
  md: 'size-9 text-[13px]',
  lg: 'size-12 text-base',
  xl: 'size-20 text-2xl',
};
const dotSizes = { xs: 'size-2', sm: 'size-2.5', md: 'size-2.5', lg: 'size-3', xl: 'size-4' };

/** Profile picture (user.avatarUrl) or initials with a stable color, optional presence dot. */
export default function Avatar({ user, size = 'md', online, className, ring }) {
  const [broken, setBroken] = useState(null);
  const src = user?.avatarUrl && broken !== user.avatarUrl ? mediaUrl(user.avatarUrl) : null;
  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      {src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setBroken(user.avatarUrl)}
          className={cn('rounded-full bg-mist-200 object-cover', sizes[size].split(' ')[0], ring && 'ring-2 ring-white')}
        />
      ) : (
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-full font-display font-semibold select-none',
          sizes[size],
          avatarTone(user?.id || user?.email || ''),
          ring && 'ring-2 ring-white'
        )}
        aria-hidden
      >
        {initials(user)}
      </span>
      )}
      {online !== undefined && (
        <span
          className={cn('absolute right-0 bottom-0 rounded-full ring-2 ring-white', dotSizes[size], online ? 'bg-emerald-500' : 'bg-navy-200')}
          title={online ? 'Online' : 'Offline'}
        />
      )}
    </span>
  );
}

export function AvatarStack({ users = [], max = 4, size = 'xs', total }) {
  const shown = users.slice(0, max);
  const rest = (total ?? users.length) - shown.length;
  return (
    <div className="flex -space-x-1.5">
      {shown.map((u) => (
        <Avatar key={u.id || u.email} user={u} size={size} ring />
      ))}
      {rest > 0 && (
        <span className={cn('inline-flex items-center justify-center rounded-full bg-mist-300 font-semibold text-navy-800 ring-2 ring-white', sizes[size])}>
          +{rest}
        </span>
      )}
    </div>
  );
}
