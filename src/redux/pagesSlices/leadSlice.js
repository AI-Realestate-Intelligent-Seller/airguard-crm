import { createSlice } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

export const getLeadsAsyncThunk = createApiThunk('leads/getLeads', async (params) => (await ApiRequests.getLeads(params)).data);
export const getLeadStatsAsyncThunk = createApiThunk('leads/getLeadStats', async () => (await ApiRequests.getLeadStats()).data, { silent: true });
export const getLeadAsyncThunk = createApiThunk('leads/getLead', async (id) => (await ApiRequests.getLead(id)).data, { silent: true });
export const getLeadActivityAsyncThunk = createApiThunk('leads/getLeadActivity', async (id) => (await ApiRequests.getLeadActivity(id)).data, { silent: true });

export const createLeadAsyncThunk = createApiThunk('leads/createLead', async (body) => {
  const { data } = await ApiRequests.createLead(body);
  toast.success(`Lead ${data.reference} added`);
  return data;
});

export const updateLeadAsyncThunk = createApiThunk('leads/updateLead', async ({ id, silent, ...body }) => {
  const { data } = await ApiRequests.updateLead(id, body);
  if (!silent) toast.success('Lead updated');
  return data;
});

export const convertLeadAsyncThunk = createApiThunk('leads/convertLead', async ({ id, ...body }) => {
  const { data } = await ApiRequests.convertLead(id, body);
  toast.success(`Sent to sales as ${data.deal.reference}${data.deal.owner ? ` · ${data.deal.owner.firstName}` : ''}`);
  return data;
});

export const deleteLeadAsyncThunk = createApiThunk('leads/deleteLead', async (id) => {
  await ApiRequests.deleteLead(id);
  toast.success('Lead deleted');
  return id;
});

const emptyPage = { results: [], page: 1, limit: 25, totalPages: 0, totalResults: 0 };
const RECORD_THUNKS = [getLeadAsyncThunk, createLeadAsyncThunk, updateLeadAsyncThunk];

const replace = (state, lead) => {
  state.current = lead;
  state.list.results = state.list.results.map((l) => (l.id === lead.id ? { ...l, ...lead } : l));
};

const leadSlice = createSlice({
  name: 'leads',
  initialState: { list: emptyPage, stats: null, current: null, activity: [], ...thunkStatusState },
  reducers: {
    clearCurrentLead: (state) => {
      state.current = null;
      state.activity = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getLeadsAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = payload;
      })
      .addCase(getLeadStatsAsyncThunk.fulfilled, (state, { payload }) => {
        state.stats = payload;
      })
      .addCase(getLeadActivityAsyncThunk.fulfilled, (state, { payload }) => {
        state.activity = payload.results;
      })
      .addCase(convertLeadAsyncThunk.fulfilled, (state, { payload }) => {
        replace(state, payload.lead);
      })
      .addCase(deleteLeadAsyncThunk.fulfilled, (state, { payload }) => {
        state.list.results = state.list.results.filter((l) => l.id !== payload);
        if (state.current?.id === payload) state.current = null;
      })
      .addMatcher(
        (a) => RECORD_THUNKS.some((t) => t.fulfilled.match(a)),
        (state, { payload }) => replace(state, payload)
      );
    addThunkStatusMatchers(builder, 'leads');
  },
});

export const { clearCurrentLead } = leadSlice.actions;
export default leadSlice.reducer;
