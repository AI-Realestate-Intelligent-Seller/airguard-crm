import { createSlice } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

export const getSubscribersAsyncThunk = createApiThunk('newsletter/getSubscribers', async (params) => (await ApiRequests.getSubscribers(params)).data);
export const getNewsletterStatsAsyncThunk = createApiThunk('newsletter/getNewsletterStats', async (days) => (await ApiRequests.getNewsletterStats(days)).data, { silent: true });

export const addSubscriberAsyncThunk = createApiThunk('newsletter/addSubscriber', async (body) => {
  const { data } = await ApiRequests.addSubscriber(body);
  toast.success(`${data.email} subscribed`);
  return data;
});

export const setSubscriberStatusAsyncThunk = createApiThunk('newsletter/setSubscriberStatus', async ({ id, ...body }) => {
  const { data } = await ApiRequests.setSubscriberStatus(id, body);
  toast.success(data.status === 'subscribed' ? `${data.email} resubscribed` : `${data.email} unsubscribed`);
  return data;
});

export const deleteSubscriberAsyncThunk = createApiThunk('newsletter/deleteSubscriber', async (id) => {
  await ApiRequests.deleteSubscriber(id);
  toast.success('Subscriber erased');
  return id;
});

/** Downloads the CSV through the authenticated API client. */
export const exportSubscribersAsyncThunk = createApiThunk('newsletter/exportSubscribers', async (params) => {
  const res = await ApiRequests.exportSubscribers(params);
  const name = /filename="([^"]+)"/.exec(res.headers['content-disposition'] || '')?.[1] || 'newsletter-subscribers.csv';
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return name;
});

const emptyPage = { results: [], page: 1, limit: 25, totalPages: 0, totalResults: 0 };

const newsletterSlice = createSlice({
  name: 'newsletter',
  initialState: { list: emptyPage, stats: null, ...thunkStatusState },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(getSubscribersAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = payload;
      })
      .addCase(getNewsletterStatsAsyncThunk.fulfilled, (state, { payload }) => {
        state.stats = payload;
      })
      .addCase(setSubscriberStatusAsyncThunk.fulfilled, (state, { payload }) => {
        state.list.results = state.list.results.map((s) => (s.id === payload.id ? payload : s));
      })
      .addCase(deleteSubscriberAsyncThunk.fulfilled, (state, { payload }) => {
        state.list.results = state.list.results.filter((s) => s.id !== payload);
      });
    addThunkStatusMatchers(builder, 'newsletter');
  },
});

export default newsletterSlice.reducer;
