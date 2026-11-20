import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Mail, MailOpen, Settings2, Trash2 } from 'lucide-react';
import { Button, Card, Checkbox, ConfirmDialog, Drawer, EmptyState, IconButton, PageHeader, Pagination, SegmentedControl, Select, SelectionBar, Skeleton, Switch, Tooltip } from '@/components/ui';
import NotificationItem from '@/components/notifications/NotificationItem';
import { categoryMeta } from '@/components/notifications/notificationMeta';
import {
  deleteNotificationsAsyncThunk,
  getNotificationPrefsAsyncThunk,
  getNotificationsAsyncThunk,
  markNotificationsReadAsyncThunk,
  updateNotificationPrefsAsyncThunk,
} from '@/redux/pagesSlices/notificationSlice';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { playChime } from '@/hooks/useLiveNotifications';
import { dayLabel } from '@/utils/format';

const DEFAULTS = { status: 'all', category: '', page: '1', limit: '25', settings: '' };

/** Group by day: Today, Yesterday, then the date. */
const groupByDay = (list) =>
  list.reduce((groups, n) => {
    const label = dayLabel(n.createdAt);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(n);
    else groups.push({ label, items: [n] });
    return groups;
  }, []);

function PreferencesDrawer({ open, onClose }) {
  const dispatch = useDispatch();
  const prefs = useSelector((s) => s.notifications.prefs);
  const save = (patch) => dispatch(updateNotificationPrefsAsyncThunk(patch));
  const desktopBlocked = typeof Notification !== 'undefined' && Notification.permission === 'denied';

  const setDesktop = async (on) => {
    if (on && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      const answer = await Notification.requestPermission();
      if (answer !== 'granted') return;
    }
    save({ desktop: on });
  };

  return (
    <Drawer open={open} onClose={onClose} title="Notification settings" description="What you're told about, and how. Settings follow you to every device you sign in on.">
      {!prefs ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : (
        <div className="space-y-7">
          <section className="space-y-4">
            <p className="text-[13px] font-semibold text-navy-900">While the CRM is open</p>
            <Switch checked={prefs.toasts} onChange={(v) => save({ toasts: v })} label="Pop-up alerts" description="A short alert in the corner when something new arrives, with a button to open it" />
            <div className="flex items-start justify-between gap-3">
              <Switch checked={prefs.sound} onChange={(v) => save({ sound: v })} label="Play a sound" description="A soft chime with each new notification" />
              <Button size="xs" variant="ghost" onClick={playChime}>
                Try it
              </Button>
            </div>
            <Switch
              checked={prefs.desktop && !desktopBlocked}
              onChange={setDesktop}
              disabled={desktopBlocked || typeof Notification === 'undefined'}
              label="Desktop alerts when the CRM is in the background"
              description={desktopBlocked ? 'Your browser blocks notifications for this site; allow them in the site settings first.' : 'Your browser asks for permission the first time.'}
            />
          </section>
          <section className="space-y-3">
            <div>
              <p className="text-[13px] font-semibold text-navy-900">What you're told about</p>
              <p className="text-[12px] text-muted">You only get what your role covers. Turning a topic off stops new notifications about it; nothing else changes.</p>
            </div>
            <ul className="divide-y divide-line rounded-xl px-3 ring-1 ring-line">
              {prefs.categories.map((c) => {
                const meta = categoryMeta[c.value];
                const Icon = meta?.icon || Bell;
                return (
                  <li key={c.value} className="flex items-center gap-3 py-2.5">
                    <span className={`flex size-7 items-center justify-center rounded-full ${meta?.tint || ''}`} aria-hidden>
                      <Icon className="size-3.5" />
                    </span>
                    <span className="flex-1 text-[13px] font-medium text-ink">{c.label}</span>
                    <Switch
                      checked={!prefs.muted.includes(c.value)}
                      onChange={(on) => save({ muted: on ? prefs.muted.filter((m) => m !== c.value) : [...prefs.muted, c.value] })}
                      aria-label={`Notify me about ${c.label}`}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}
    </Drawer>
  );
}

/** Every notification you've had: filter, mark read / unread, delete, and your settings. */
export default function NotificationsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { list, unreadCount, loadings } = useSelector((s) => s.notifications);
  const [filters, setFilters] = useUrlFilters(DEFAULTS);
  const [selected, setSelected] = useState([]);
  const [confirm, setConfirm] = useState(null); // 'selected' | 'read'

  const load = useCallback(() => {
    setSelected([]);
    dispatch(
      getNotificationsAsyncThunk({
        status: filters.status,
        page: Number(filters.page),
        limit: Number(filters.limit),
        ...(filters.category && { category: filters.category }),
      })
    );
  }, [dispatch, filters.status, filters.category, filters.page, filters.limit]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (filters.settings) dispatch(getNotificationPrefsAsyncThunk());
  }, [filters.settings, dispatch]);

  const rows = list.results;
  const open = (n) => {
    if (!n.read) dispatch(markNotificationsReadAsyncThunk({ ids: [n.id] }));
    if (n.link) navigate(n.link);
  };
  const toggle = (id, on) => setSelected((s) => (on ? [...s, id] : s.filter((x) => x !== id)));
  const allShown = rows.length > 0 && rows.every((n) => selected.includes(n.id));

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Notifications' }]}
        title="Notifications"
        description={unreadCount ? `${unreadCount} unread. New ones appear here, in the bell and as alerts while you have the CRM open.` : "You're all caught up. New ones appear here, in the bell and as alerts while you have the CRM open."}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" icon={CheckCheck} disabled={!unreadCount} onClick={() => dispatch(markNotificationsReadAsyncThunk({ all: true }))}>
              Mark all as read
            </Button>
            <Tooltip content="Delete every read notification">
              <IconButton icon={Trash2} variant="secondary" label="Delete read notifications" onClick={() => setConfirm('read')} />
            </Tooltip>
            <Button variant="secondary" icon={Settings2} onClick={() => setFilters({ settings: '1' }, { resetPage: false })}>
              Settings
            </Button>
          </div>
        }
      />

      <Card className="animate-slide-up">
        <div className="flex flex-col gap-3 border-b border-line bg-surface-muted/60 px-5 py-3 sm:flex-row sm:items-center">
          <SegmentedControl
            aria-label="Show"
            items={[
              { value: 'all', label: 'All' },
              { value: 'unread', label: 'Unread', count: unreadCount },
            ]}
            value={filters.status}
            onChange={(v) => setFilters({ status: v })}
          />
          <Select
            size="sm"
            className="sm:ml-auto sm:w-52"
            aria-label="Topic"
            value={filters.category}
            onChange={(v) => setFilters({ category: v })}
            options={[{ value: '', label: 'All topics' }, ...Object.entries(categoryMeta).filter(([k]) => k !== 'products').map(([value, m]) => ({ value, label: m.label }))]}
          />
        </div>
        <SelectionBar count={selected.length} noun="notification" onClear={() => setSelected([])}>
          <Button size="sm" variant="secondary" icon={MailOpen} onClick={() => dispatch(markNotificationsReadAsyncThunk({ ids: selected })).then(() => setSelected([]))}>
            Mark read
          </Button>
          <Button size="sm" variant="secondary" icon={Mail} onClick={() => dispatch(markNotificationsReadAsyncThunk({ ids: selected, read: false })).then(() => setSelected([]))}>
            Mark unread
          </Button>
          <Button size="sm" variant="danger" icon={Trash2} onClick={() => setConfirm('selected')}>
            Delete
          </Button>
        </SelectionBar>

        {loadings.getNotifications && !rows.length ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : !rows.length ? (
          <EmptyState
            icon={Bell}
            title={filters.status === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            description="When something is assigned to you, or a new request arrives for your team, you'll see it here."
          />
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-line px-5 py-2">
              <Checkbox
                aria-label={allShown ? 'Clear the selection' : 'Select every notification shown'}
                checked={allShown}
                indeterminate={selected.length > 0 && !allShown}
                onChange={(on) => setSelected(on ? rows.map((n) => n.id) : [])}
              />
              <span className="text-[12px] text-muted">Select</span>
            </div>
            {groupByDay(rows).map((g) => (
              <section key={g.label} aria-label={g.label}>
                <p className="border-b border-line bg-surface-muted/50 px-5 py-1.5 text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase">{g.label}</p>
                <ul className="divide-y divide-line">
                  {g.items.map((n) => (
                    <NotificationItem
                      key={n.id}
                      notification={n}
                      onOpen={() => open(n)}
                      leading={
                        <span className="mt-1.5">
                          <Checkbox aria-label={`Select ${n.title}`} checked={selected.includes(n.id)} onChange={(on) => toggle(n.id, on)} />
                        </span>
                      }
                      actions={
                        <span className="flex shrink-0 items-start gap-0.5 opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                          <IconButton
                            icon={n.read ? Mail : MailOpen}
                            size="xs"
                            label={n.read ? `Mark "${n.title}" unread` : `Mark "${n.title}" read`}
                            onClick={() => dispatch(markNotificationsReadAsyncThunk({ ids: [n.id], read: !n.read }))}
                          />
                          <IconButton icon={Trash2} size="xs" label={`Delete "${n.title}"`} onClick={() => dispatch(deleteNotificationsAsyncThunk({ ids: [n.id] }))} />
                        </span>
                      }
                    />
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
        <div className="border-t border-line">
          <Pagination {...list} pageSizes={[25, 50, 100]} onPageChange={(page) => setFilters({ page }, { resetPage: false })} onLimitChange={(limit) => setFilters({ limit })} />
        </div>
      </Card>

      <PreferencesDrawer open={!!filters.settings} onClose={() => setFilters({ settings: '' }, { resetPage: false })} />
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm === 'read' ? 'Delete every read notification?' : `Delete ${selected.length} ${selected.length === 1 ? 'notification' : 'notifications'}?`}
        description="They're removed from your list. The records they point to aren't affected."
        confirmLabel="Delete"
        loading={loadings.delete}
        onConfirm={async () => {
          await dispatch(deleteNotificationsAsyncThunk(confirm === 'read' ? { read: true } : { ids: selected }));
          setConfirm(null);
          setSelected([]);
          load();
        }}
      />
    </div>
  );
}
