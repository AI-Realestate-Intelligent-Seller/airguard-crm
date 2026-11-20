import { createSlice } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

const STAGE_TOASTS = { won: 'Deal won', lost: 'Deal marked lost' };

export const getDealsAsyncThunk = createApiThunk('deals/getDeals', async (params) => (await ApiRequests.getDeals(params)).data);
/** Every open deal for the board (one request, up to 500). */
export const getBoardAsyncThunk = createApiThunk('deals/getBoard', async (params) => (await ApiRequests.getDeals({ ...params, status: 'open', limit: 500, sortBy: 'updatedAt:desc' })).data);
export const getDealStatsAsyncThunk = createApiThunk('deals/getDealStats', async () => (await ApiRequests.getDealStats()).data, { silent: true });
export const getDealAsyncThunk = createApiThunk('deals/getDeal', async (id) => (await ApiRequests.getDeal(id)).data, { silent: true });
export const getDealActivityAsyncThunk = createApiThunk('deals/getDealActivity', async (id) => (await ApiRequests.getDealActivity(id)).data, { silent: true });

export const createDealAsyncThunk = createApiThunk('deals/createDeal', async (body) => {
  const { data } = await ApiRequests.createDeal(body);
  toast.success(`Deal ${data.reference} added`);
  return data;
});

export const updateDealAsyncThunk = createApiThunk('deals/updateDeal', async ({ id, silent, ...body }) => {
  const { data } = await ApiRequests.updateDeal(id, body);
  if (!silent) toast.success('Deal updated');
  return data;
});

export const setDealStageAsyncThunk = createApiThunk('deals/setDealStage', async ({ id, label, ...body }) => {
  const { data } = await ApiRequests.setDealStage(id, body);
  toast.success(STAGE_TOASTS[body.stage] || `${data.reference} moved to ${label || body.stage}`);
  return data;
});

export const deleteDealAsyncThunk = createApiThunk('deals/deleteDeal', async (id) => {
  await ApiRequests.deleteDeal(id);
  toast.success('Deal deleted');
  return id;
});

const emptyPage = { results: [], page: 1, limit: 25, totalPages: 0, totalResults: 0 };
const RECORD_THUNKS = [getDealAsyncThunk, createDealAsyncThunk, updateDealAsyncThunk, setDealStageAsyncThunk];

const dealSlice = createSlice({
  name: 'deals',
  initialState: { list: emptyPage, board: [], stats: null, current: null, activity: [], ...thunkStatusState },
  reducers: {
    clearCurrentDeal: (state) => {
      state.current = null;
      state.activity = [];
    },
    /** Optimistic board move while the stage request is in flight. */
    moveOnBoard: (state, { payload: { id, stage } }) => {
      state.board = state.board.map((d) => (d.id === id ? { ...d, stage } : d));
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getDealsAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = payload;
      })
      .addCase(getBoardAsyncThunk.fulfilled, (state, { payload }) => {
        state.board = payload.results;
      })
      .addCase(getDealStatsAsyncThunk.fulfilled, (state, { payload }) => {
        state.stats = payload;
      })
      .addCase(getDealActivityAsyncThunk.fulfilled, (state, { payload }) => {
        state.activity = payload.results;
      })
      .addCase(deleteDealAsyncThunk.fulfilled, (state, { payload }) => {
        state.list.results = state.list.results.filter((d) => d.id !== payload);
        state.board = state.board.filter((d) => d.id !== payload);
        if (state.current?.id === payload) state.current = null;
      })
      .addMatcher(
        (a) => RECORD_THUNKS.some((t) => t.fulfilled.match(a)),
        (state, { payload }) => {
          state.current = payload;
          state.list.results = state.list.results.map((d) => (d.id === payload.id ? { ...d, ...payload } : d));
          // won / lost deals leave the board
          state.board = payload.isOpen ? state.board.map((d) => (d.id === payload.id ? { ...d, ...payload } : d)) : state.board.filter((d) => d.id !== payload.id);
        }
      );
    addThunkStatusMatchers(builder, 'deals');
  },
});

export const { clearCurrentDeal, moveOnBoard } = dealSlice.actions;
export default dealSlice.reducer;
