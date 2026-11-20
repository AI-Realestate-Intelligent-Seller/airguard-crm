import { createSlice } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

/** Latest few for the bell. */
export const getRecentNotificationsAsyncThunk = createApiThunk('notifications/getRecent', async () => (await ApiRequests.getNotifications({ limit: 10 })).data, { silent: true });
/** The notifications page. */
export const getNotificationsAsyncThunk = createApiThunk('notifications/getNotifications', async (params) => (await ApiRequests.getNotifications(params)).data);
export const markNotificationsReadAsyncThunk = createApiThunk('notifications/markRead', async (body) => ({ ...body, ...(await ApiRequests.markNotificationsRead(body)).data }), { silent: true });
export const deleteNotificationsAsyncThunk = createApiThunk('notifications/delete', async (body) => {
  const { data } = await ApiRequests.deleteNotifications(body);
  toast.success(`${data.deleted} ${data.deleted === 1 ? 'notification' : 'notifications'} deleted`);
  return { ...body, ...data };
});
export const getNotificationPrefsAsyncThunk = createApiThunk('notifications/getPrefs', async () => (await ApiRequests.getNotificationPrefs()).data, { silent: true });
export const updateNotificationPrefsAsyncThunk = createApiThunk('notifications/updatePrefs', async (body) => (await ApiRequests.updateNotificationPrefs(body)).data);

const emptyPage = { results: [], page: 1, limit: 25, totalPages: 0, totalResults: 0 };
const applyRead = (list, { ids, all, read = true }) =>
  list.map((n) => (all || ids?.includes(n.id) ? { ...n, read, readAt: read ? n.readAt || new Date().toISOString() : null } : n));

const notificationSlice = createSlice({
  name: 'notifications',
  initialState: { unreadCount: 0, recent: [], list: emptyPage, prefs: null, live: 'connecting', ...thunkStatusState },
  reducers: {
    /** A new one arrived (live stream or catch-up). */
    received: (state, { payload }) => {
      if (state.recent.some((n) => n.id === payload.id)) return;
      state.recent = [payload, ...state.recent].slice(0, 10);
      if (!payload.read) state.unreadCount += 1;
      if (state.list.page === 1 && !state.list.results.some((n) => n.id === payload.id)) {
        state.list.results = [payload, ...state.list.results];
        state.list.totalResults += 1;
      }
    },
    setUnreadCount: (state, { payload }) => {
      state.unreadCount = payload;
    },
    setLive: (state, { payload }) => {
      state.live = payload; // 'live' | 'connecting' | 'polling' | 'offline'
    },
    resetNotifications: () => ({ unreadCount: 0, recent: [], list: emptyPage, prefs: null, live: 'connecting', ...thunkStatusState }),
  },
  extraReducers: (builder) => {
    builder
      .addCase(getRecentNotificationsAsyncThunk.fulfilled, (state, { payload }) => {
        state.recent = payload.results;
        state.unreadCount = payload.unreadCount;
      })
      .addCase(getNotificationsAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = payload;
        state.unreadCount = payload.unreadCount;
      })
      .addCase(markNotificationsReadAsyncThunk.pending, (state, { meta }) => {
        // optimistic: the badge and rows change at once
        state.recent = applyRead(state.recent, meta.arg);
        state.list.results = applyRead(state.list.results, meta.arg);
      })
      .addCase(markNotificationsReadAsyncThunk.fulfilled, (state, { payload }) => {
        state.unreadCount = payload.unreadCount;
      })
      .addCase(deleteNotificationsAsyncThunk.fulfilled, (state, { payload }) => {
        const gone = (n) => (payload.read ? n.read : payload.ids?.includes(n.id));
        state.recent = state.recent.filter((n) => !gone(n));
        state.list.results = state.list.results.filter((n) => !gone(n));
        state.unreadCount = payload.unreadCount;
      })
      .addMatcher(
        (a) => getNotificationPrefsAsyncThunk.fulfilled.match(a) || updateNotificationPrefsAsyncThunk.fulfilled.match(a),
        (state, { payload }) => {
          state.prefs = payload;
        }
      );
    addThunkStatusMatchers(builder, 'notifications');
  },
});

export const { received, setUnreadCount, setLive, resetNotifications } = notificationSlice.actions;
export default notificationSlice.reducer;
