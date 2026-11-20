import { useEffect, useRef } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { tokenStorage } from '@/utils/storage';
import { readEventStream } from '@/utils/eventStream';
import {
  getNotificationPrefsAsyncThunk,
  getRecentNotificationsAsyncThunk,
  markNotificationsReadAsyncThunk,
  received,
  resetNotifications,
  setLive,
  setUnreadCount,
} from '@/redux/pagesSlices/notificationSlice';

const POLL_MS = 30000;
const BASE_TITLE = typeof document !== 'undefined' ? document.title.replace(/^\(\d+\+?\)\s*/, '') : '';

/** A short two-note chime made on the fly (no sound file to load). */
export const playChime = () => {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    // a limiter on the way out: loud enough to notice, without clipping where the notes overlap
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.ratio.value = 12;
    limiter.connect(ctx.destination);
    [880, 1320].forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.14;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.7, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      gain.connect(limiter);
      // the note plus a quieter octave above it: a brighter bell tone that carries further
      [
        [freq, 'triangle', 1],
        [freq * 2, 'sine', 0.35],
      ].forEach(([f, type, level]) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.value = f;
        g.gain.value = level;
        osc.connect(g).connect(gain);
        osc.start(t);
        osc.stop(t + 0.6);
      });
    });
    setTimeout(() => ctx.close(), 1200);
  } catch {
    // audio blocked: nothing to do
  }
};

/**
 * Keeps notifications live while the CRM is open (mounted once, in the dashboard layout):
 *  - a streaming connection pushes new ones as they happen; when the server ends it (it does so
 *    regularly) we reconnect and fetch anything newer than the last one we saw;
 *  - if live updates are off or keep failing, it checks every 30 s instead;
 *  - each new one: a toast with "Open", an optional chime, a desktop notification when the tab
 *    is in the background (if allowed), and the unread count in the tab title.
 */
export function useLiveNotifications() {
  const dispatch = useDispatch();
  const store = useStore();
  const navigate = useNavigate();
  const user = useSelector((s) => s.auth.user);
  const unread = useSelector((s) => s.notifications.unreadCount);
  const navRef = useRef(navigate);
  navRef.current = navigate;

  // the count in the browser tab title
  useEffect(() => {
    document.title = unread ? `(${unread > 99 ? '99+' : unread}) ${BASE_TITLE}` : BASE_TITLE;
  }, [unread]);
  useEffect(() => () => {
    document.title = BASE_TITLE;
  }, []);

  useEffect(() => {
    if (!user?.id) return undefined;
    const controller = new AbortController();
    let stopped = false;
    let lastSeen = new Date().toISOString();
    let failures = 0;
    let pollTimer = null;

    const prefs = () => store.getState().notifications.prefs || { toasts: true, sound: false, desktop: false };

    const open = (n) => {
      dispatch(markNotificationsReadAsyncThunk({ ids: [n.id] }));
      if (n.link) navRef.current(n.link);
    };

    const alert = (n) => {
      const p = prefs();
      if (p.toasts) {
        toast(n.title, {
          id: `notification-${n.id}`,
          description: n.body || undefined,
          duration: 7000,
          action: n.link ? { label: 'Open', onClick: () => open(n) } : undefined,
        });
      }
      if (p.sound) playChime();
      if (p.desktop && document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          const d = new Notification(n.title, { body: n.body || '', tag: n.id });
          d.onclick = () => {
            window.focus();
            open(n);
            d.close();
          };
        } catch {
          // some browsers only allow this from a service worker
        }
      }
    };

    const take = (n) => {
      if (n.createdAt > lastSeen) lastSeen = n.createdAt;
      dispatch(received(n));
    };

    /** Anything newer than the last one we saw (after a reconnect, or when polling). */
    const catchUp = async ({ quiet = false } = {}) => {
      const { data } = await ApiRequests.getNotifications({ since: lastSeen, limit: 50 });
      const fresh = [...data.results].reverse();
      fresh.forEach(take);
      dispatch(setUnreadCount(data.unreadCount));
      if (quiet || !fresh.length) return;
      if (fresh.length > 3) toast(`${fresh.length} new notifications`, { action: { label: 'See all', onClick: () => navRef.current('/notifications') } });
      else fresh.forEach(alert);
    };

    const poll = () => {
      dispatch(setLive('polling'));
      const tick = async () => {
        if (stopped) return;
        try {
          await catchUp();
        } catch {
          // try again next time
        }
        pollTimer = setTimeout(tick, POLL_MS);
      };
      pollTimer = setTimeout(tick, POLL_MS);
    };

    const connect = async () => {
      let first = true;
      while (!stopped) {
        try {
          dispatch(setLive(first ? 'connecting' : 'live'));
          await readEventStream('/notifications/stream', {
            token: tokenStorage.getAccess(),
            signal: controller.signal,
            onEvent: (event, data) => {
              if (event === 'hello') {
                dispatch(setLive('live'));
                dispatch(setUnreadCount(data.unreadCount));
                failures = 0;
                if (!first) catchUp().catch(() => {}); // what arrived while we were reconnecting
                first = false;
              } else if (event === 'notification') {
                take(data);
                alert(data);
              } else if (event === 'count') {
                dispatch(setUnreadCount(data.unreadCount));
              }
            },
          });
          // the server closed it on schedule: reconnect straight away
        } catch (err) {
          if (stopped || err.name === 'AbortError') return;
          if (err.status === 204) return poll(); // live updates are switched off on the server
          if (err.status === 401) {
            // expired access token: any API call refreshes it, then we reconnect
            try {
              await ApiRequests.getUnreadCount();
            } catch {
              return undefined; // signed out
            }
          } else {
            failures += 1;
            dispatch(setLive('offline'));
            if (failures >= 5) return poll(); // the host doesn't allow streaming: check every 30 s
            await new Promise((r) => setTimeout(r, Math.min(30000, 1000 * 2 ** failures)));
          }
        }
      }
      return undefined;
    };

    dispatch(getRecentNotificationsAsyncThunk());
    dispatch(getNotificationPrefsAsyncThunk());
    connect();
    return () => {
      stopped = true;
      controller.abort();
      clearTimeout(pollTimer);
      dispatch(resetNotifications());
    };
  }, [user?.id, dispatch, store]);
}
