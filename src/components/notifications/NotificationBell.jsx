import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Settings2 } from 'lucide-react';
import { Button, IconButton, Tooltip } from '@/components/ui';
import { markNotificationsReadAsyncThunk } from '@/redux/pagesSlices/notificationSlice';
import { usePopover } from '@/hooks/usePopover';
import { cn } from '@/utils/cn';
import NotificationItem from './NotificationItem';

const LIVE_LABEL = { live: 'Live', connecting: 'Connecting…', polling: 'Checking every 30 s', offline: 'Reconnecting…' };

/** Top-bar bell: live unread badge, the latest notifications, mark all read, link to the page. */
export default function NotificationBell() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { unreadCount, recent, live } = useSelector((s) => s.notifications);
  const { open, setOpen, refs, floatingStyles } = usePopover({ placement: 'bottom-end', offset: 8 });

  const go = (path) => {
    setOpen(false);
    navigate(path);
  };
  const openOne = (n) => {
    if (!n.read) dispatch(markNotificationsReadAsyncThunk({ ids: [n.id] }));
    if (n.link) go(n.link);
  };

  return (
    <>
      <span ref={refs.setReference} className="relative inline-flex">
        <IconButton
          icon={Bell}
          label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={cn(unreadCount > 0 && 'text-navy-900')}
        />
        {unreadCount > 0 && (
          <span
            className="pointer-events-none absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] animate-scale-in items-center justify-center rounded-full bg-danger-600 px-1 text-[10.5px] font-bold text-white tabular-nums ring-2 ring-canvas"
            aria-hidden
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </span>
      {open &&
        createPortal(
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            role="dialog"
            aria-label="Notifications"
            className="z-50 flex max-h-[min(560px,80vh)] w-[min(400px,calc(100vw-24px))] animate-scale-in flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-pop"
          >
            <header className="flex items-center gap-2 border-b border-line px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-ink">Notifications</p>
                <p className="flex items-center gap-1.5 text-[11.5px] text-muted">
                  <span className={cn('size-1.5 rounded-full', live === 'live' ? 'bg-emerald-500' : live === 'polling' ? 'bg-amber-500' : 'bg-navy-300')} aria-hidden />
                  {LIVE_LABEL[live] || 'Live'}
                  {unreadCount > 0 && ` · ${unreadCount} unread`}
                </p>
              </div>
              {unreadCount > 0 && (
                <Tooltip content="Mark all as read">
                  <IconButton icon={CheckCheck} size="sm" label="Mark all as read" onClick={() => dispatch(markNotificationsReadAsyncThunk({ all: true }))} />
                </Tooltip>
              )}
              <Tooltip content="Open the notifications page">
                <IconButton icon={Settings2} size="sm" label="Open the notifications page" onClick={() => go('/notifications')} />
              </Tooltip>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {recent.length ? (
                <ul aria-label="Latest notifications" className="divide-y divide-line">
                  {recent.map((n) => (
                    <NotificationItem key={n.id} notification={n} onOpen={() => openOne(n)} compact />
                  ))}
                </ul>
              ) : (
                <div className="px-6 py-10 text-center">
                  <Bell className="mx-auto size-6 text-subtle" />
                  <p className="mt-2 text-[13px] font-medium text-ink">You're all caught up</p>
                  <p className="text-[12px] text-muted">New assignments and requests for your team show up here as they happen.</p>
                </div>
              )}
            </div>
            <footer className="border-t border-line p-2">
              <Button variant="ghost" className="w-full" onClick={() => go('/notifications')}>
                See all notifications
              </Button>
            </footer>
          </div>,
          document.body
        )}
    </>
  );
}
