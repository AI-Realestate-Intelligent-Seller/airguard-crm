import { createSlice } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

export const getTicketsAsyncThunk = createApiThunk('support/getTickets', async (params) => (await ApiRequests.getTickets(params)).data);
export const getTicketStatsAsyncThunk = createApiThunk('support/getTicketStats', async () => (await ApiRequests.getTicketStats()).data, { silent: true });
export const getTicketAsyncThunk = createApiThunk('support/getTicket', async (id) => (await ApiRequests.getTicket(id)).data, { silent: true });
export const getTicketActivityAsyncThunk = createApiThunk('support/getTicketActivity', async (id) => (await ApiRequests.getTicketActivity(id)).data, { silent: true });

export const createTicketAsyncThunk = createApiThunk('support/createTicket', async (body) => {
  const { data } = await ApiRequests.createTicket(body);
  toast.success(`Ticket ${data.reference} created`);
  return data;
});

export const updateTicketAsyncThunk = createApiThunk('support/updateTicket', async ({ id, ...body }) => (await ApiRequests.updateTicket(id, body)).data);

export const setTicketStatusAsyncThunk = createApiThunk('support/setTicketStatus', async ({ id, status }) => (await ApiRequests.setTicketStatus(id, status)).data);

export const assignTicketAsyncThunk = createApiThunk('support/assignTicket', async ({ id, assigneeId }) => {
  const { data } = await ApiRequests.assignTicket(id, assigneeId);
  toast.success(data.assignee ? `Assigned to ${data.assignee.firstName}` : 'Ticket unassigned');
  return data;
});

export const addTicketMessageAsyncThunk = createApiThunk('support/addTicketMessage', async ({ id, ...body }) => (await ApiRequests.addTicketMessage(id, body)).data);

export const deleteTicketAsyncThunk = createApiThunk('support/deleteTicket', async (id) => {
  await ApiRequests.deleteTicket(id);
  toast.success('Ticket deleted');
  return id;
});

const emptyPage = { results: [], page: 1, limit: 25, totalPages: 0, totalResults: 0 };

const supportSlice = createSlice({
  name: 'support',
  initialState: { list: emptyPage, stats: null, current: null, activity: [], ...thunkStatusState },
  reducers: {
    clearCurrentTicket: (state) => {
      state.current = null;
      state.activity = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getTicketsAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = payload;
      })
      .addCase(getTicketStatsAsyncThunk.fulfilled, (state, { payload }) => {
        state.stats = payload;
      })
      .addCase(getTicketActivityAsyncThunk.fulfilled, (state, { payload }) => {
        state.activity = payload.results;
      })
      .addCase(deleteTicketAsyncThunk.fulfilled, (state, { payload }) => {
        state.list.results = state.list.results.filter((t) => t.id !== payload);
        if (state.current?.id === payload) state.current = null;
      })
      .addMatcher(
        (a) =>
          [getTicketAsyncThunk, createTicketAsyncThunk, updateTicketAsyncThunk, setTicketStatusAsyncThunk, assignTicketAsyncThunk, addTicketMessageAsyncThunk].some((t) =>
            t.fulfilled.match(a)
          ),
        (state, { payload }) => {
          state.current = payload;
          state.list.results = state.list.results.map((t) => (t.id === payload.id ? { ...t, ...payload } : t));
        }
      );
    addThunkStatusMatchers(builder, 'support');
  },
});

export const { clearCurrentTicket } = supportSlice.actions;
export default supportSlice.reducer;
