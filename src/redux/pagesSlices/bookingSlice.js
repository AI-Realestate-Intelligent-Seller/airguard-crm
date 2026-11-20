import { createSlice } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

export const getBookingsAsyncThunk = createApiThunk('bookings/getBookings', async (params) => (await ApiRequests.getBookings(params)).data);
export const getBookingStatsAsyncThunk = createApiThunk('bookings/getBookingStats', async () => (await ApiRequests.getBookingStats()).data, { silent: true });
export const getBookingAgendaAsyncThunk = createApiThunk('bookings/getBookingAgenda', async (params) => (await ApiRequests.getBookingAgenda(params)).data);
export const getBookingAsyncThunk = createApiThunk('bookings/getBooking', async (id) => (await ApiRequests.getBooking(id)).data);
export const getBookingActivityAsyncThunk = createApiThunk('bookings/getBookingActivity', async (id) => (await ApiRequests.getBookingActivity(id)).data, { silent: true });

export const createBookingAsyncThunk = createApiThunk('bookings/createBooking', async (body) => {
  const { data } = await ApiRequests.createBooking(body);
  toast.success(`Demo ${data.reference} created`);
  return data;
});

export const updateBookingAsyncThunk = createApiThunk('bookings/updateBooking', async ({ id, ...body }) => {
  const { data } = await ApiRequests.updateBooking(id, body);
  toast.success('Demo details saved');
  return data;
});

export const scheduleBookingAsyncThunk = createApiThunk('bookings/scheduleBooking', async ({ id, ...body }) => {
  const { data } = await ApiRequests.scheduleBooking(id, body);
  toast.success(`Demo ${data.reference} scheduled`);
  return data;
});

/** Replace the members (customers + staff). People just added to a scheduled demo get the invite. */
export const updateBookingMembersAsyncThunk = createApiThunk('bookings/updateBookingMembers', async ({ id, ...body }) => {
  const { data } = await ApiRequests.updateBookingMembers(id, body);
  toast.success(data.emailed ? `Members saved · invitation sent to ${data.emailed} new ${data.emailed === 1 ? 'member' : 'members'}` : 'Members saved');
  return data;
});

export const assignBookingAsyncThunk = createApiThunk('bookings/assignBooking', async ({ id, ownerId }) => {
  const { data } = await ApiRequests.assignBooking(id, ownerId);
  toast.success(data.owner ? `Assigned to ${data.owner.firstName}` : 'Owner removed');
  return data;
});

const transitionToasts = { complete: 'Marked as completed', no_show: 'Marked as no-show', cancel: 'Demo cancelled', reopen: 'Demo reopened' };
export const transitionBookingAsyncThunk = createApiThunk('bookings/transitionBooking', async ({ id, ...body }) => {
  const { data } = await ApiRequests.transitionBooking(id, body);
  toast.success(transitionToasts[body.action]);
  return data;
});

export const deleteBookingAsyncThunk = createApiThunk('bookings/deleteBooking', async (id) => {
  await ApiRequests.deleteBooking(id);
  toast.success('Demo deleted');
  return id;
});

const emptyPage = { results: [], page: 1, limit: 10, totalPages: 0, totalResults: 0 };

const replace = (state, booking) => {
  state.list.results = state.list.results.map((b) => (b.id === booking.id ? booking : b));
  state.agenda = state.agenda.map((b) => (b.id === booking.id ? booking : b));
  if (state.current?.id === booking.id) state.current = booking;
};

const bookingSlice = createSlice({
  name: 'bookings',
  initialState: { list: emptyPage, stats: null, agenda: [], current: null, activity: [], ...thunkStatusState },
  reducers: {
    clearCurrentBooking: (state) => {
      state.current = null;
      state.activity = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getBookingsAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = payload;
      })
      .addCase(getBookingStatsAsyncThunk.fulfilled, (state, { payload }) => {
        state.stats = payload;
      })
      .addCase(getBookingAgendaAsyncThunk.fulfilled, (state, { payload }) => {
        state.agenda = payload;
      })
      .addCase(getBookingAsyncThunk.fulfilled, (state, { payload }) => {
        state.current = payload;
      })
      .addCase(getBookingActivityAsyncThunk.fulfilled, (state, { payload }) => {
        state.activity = payload.results;
      })
      .addCase(deleteBookingAsyncThunk.fulfilled, (state, { payload }) => {
        state.list.results = state.list.results.filter((b) => b.id !== payload);
        state.agenda = state.agenda.filter((b) => b.id !== payload);
        if (state.current?.id === payload) state.current = null;
      })
      .addMatcher(
        (a) =>
          [updateBookingAsyncThunk, updateBookingMembersAsyncThunk, scheduleBookingAsyncThunk, assignBookingAsyncThunk, transitionBookingAsyncThunk].some((t) => t.fulfilled.match(a)),
        (state, { payload }) => replace(state, payload)
      );
    addThunkStatusMatchers(builder, 'bookings');
  },
});

export const { clearCurrentBooking } = bookingSlice.actions;
export default bookingSlice.reducer;
