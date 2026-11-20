import { createSlice } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

/** Inboxes (with team + live counts) — also feeds the sidebar badges. */
export const getInboxesAsyncThunk = createApiThunk('inquiries/getInboxes', async (params) => (await ApiRequests.getInboxes(params)).data, { silent: true });
export const createInboxAsyncThunk = createApiThunk('inquiries/createInbox', async (body) => {
  const { data } = await ApiRequests.createInbox(body);
  toast.success(`${data.name} inbox created`);
  return data;
});
export const updateInboxAsyncThunk = createApiThunk('inquiries/updateInbox', async ({ id, ...body }) => {
  const { data } = await ApiRequests.updateInbox(id, body);
  toast.success('Inbox settings saved');
  return data;
});

/** IMAP: read the mailbox now, then refresh the inbox counts. */
export const checkInboxEmailAsyncThunk = createApiThunk('inquiries/checkInboxEmail', async (_, { dispatch }) => {
  const { data } = await ApiRequests.checkInboxEmail();
  const parts = [data.created && `${data.created} new`, data.replies && `${data.replies} ${data.replies === 1 ? 'reply' : 'replies'}`].filter(Boolean);
  if (data.failed) toast.warning(`${data.failed} ${data.failed === 1 ? 'email' : 'emails'} couldn't be imported; they'll be retried on the next check`);
  toast.success(parts.length ? `Mailbox checked: ${parts.join(', ')}` : 'Mailbox checked: no new email');
  dispatch(getInboxesAsyncThunk());
  return data;
});

export const getInquiriesAsyncThunk = createApiThunk('inquiries/getInquiries', async (params) => (await ApiRequests.getInquiries(params)).data);
export const getInquiryStatsAsyncThunk = createApiThunk('inquiries/getInquiryStats', async (inbox) => (await ApiRequests.getInquiryStats(inbox)).data, { silent: true });
export const getInquiryAsyncThunk = createApiThunk('inquiries/getInquiry', async (id) => (await ApiRequests.getInquiry(id)).data, { silent: true });
export const getInquiryActivityAsyncThunk = createApiThunk('inquiries/getInquiryActivity', async (id) => (await ApiRequests.getInquiryActivity(id)).data, { silent: true });

export const createInquiryAsyncThunk = createApiThunk('inquiries/createInquiry', async (body) => {
  const { data } = await ApiRequests.createInquiry(body);
  toast.success(data.assignee ? `${data.reference} created and assigned to ${data.assignee.firstName}` : `${data.reference} created`);
  return data;
});
export const updateInquiryAsyncThunk = createApiThunk('inquiries/updateInquiry', async ({ id, silent, ...body }) => {
  const { data } = await ApiRequests.updateInquiry(id, body);
  if (body.inbox && !silent) toast.success(`Moved to ${data.inbox.name}`);
  return data;
});
export const setInquiryStatusAsyncThunk = createApiThunk('inquiries/setInquiryStatus', async ({ id, status }) => (await ApiRequests.setInquiryStatus(id, status)).data);
export const assignInquiryAsyncThunk = createApiThunk('inquiries/assignInquiry', async ({ id, assigneeId }) => {
  const { data } = await ApiRequests.assignInquiry(id, assigneeId);
  toast.success(data.assignee ? `Assigned to ${data.assignee.firstName}` : 'Inquiry unassigned');
  return data;
});
export const addInquiryMessageAsyncThunk = createApiThunk('inquiries/addInquiryMessage', async ({ id, ...body }) => (await ApiRequests.addInquiryMessage(id, body)).data);
export const deleteInquiryAsyncThunk = createApiThunk('inquiries/deleteInquiry', async (id) => {
  await ApiRequests.deleteInquiry(id);
  toast.success('Inquiry deleted');
  return id;
});

const emptyPage = { results: [], page: 1, limit: 25, totalPages: 0, totalResults: 0 };

const inquirySlice = createSlice({
  name: 'inquiries',
  initialState: { inboxes: [], inboundEmail: null, inboxesLoaded: false, list: emptyPage, stats: null, current: null, activity: [], ...thunkStatusState },
  reducers: {
    clearCurrentInquiry: (state) => {
      state.current = null;
      state.activity = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getInboxesAsyncThunk.fulfilled, (state, { payload }) => {
        state.inboxes = payload.inboxes;
        state.inboundEmail = payload.inboundEmail;
        state.inboxesLoaded = true;
      })
      .addCase(createInboxAsyncThunk.fulfilled, (state, { payload }) => {
        state.inboxes.push({ ...payload, counts: { open: 0, new: 0, unassigned: 0, mine: 0, followUpDue: 0, urgent: 0 } });
      })
      .addCase(updateInboxAsyncThunk.fulfilled, (state, { payload }) => {
        state.inboxes = state.inboxes.map((b) => (b.id === payload.id ? { ...b, ...payload } : b));
      })
      .addCase(getInquiriesAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = payload;
      })
      .addCase(getInquiryStatsAsyncThunk.fulfilled, (state, { payload }) => {
        state.stats = payload;
      })
      .addCase(getInquiryActivityAsyncThunk.fulfilled, (state, { payload }) => {
        state.activity = payload.results;
      })
      .addCase(deleteInquiryAsyncThunk.fulfilled, (state, { payload }) => {
        state.list.results = state.list.results.filter((q) => q.id !== payload);
        if (state.current?.id === payload) state.current = null;
      })
      .addMatcher(
        (a) => [getInquiryAsyncThunk, createInquiryAsyncThunk, updateInquiryAsyncThunk, setInquiryStatusAsyncThunk, assignInquiryAsyncThunk, addInquiryMessageAsyncThunk].some((t) => t.fulfilled.match(a)),
        (state, { payload }) => {
          const { email, otherInquiries, messages, ...row } = payload;
          state.current = payload;
          state.list.results = state.list.results.map((q) => (q.id === payload.id ? { ...q, ...row } : q));
        }
      );
    addThunkStatusMatchers(builder, 'inquiries');
  },
});

export const { clearCurrentInquiry } = inquirySlice.actions;
export default inquirySlice.reducer;
