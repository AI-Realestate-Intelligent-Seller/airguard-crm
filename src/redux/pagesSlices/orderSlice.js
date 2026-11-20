import { createSlice } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

const withEmail = (data, done, emailed) => toast.success(data.emailed ? `${done} · ${emailed}` : done);

export const getOrdersAsyncThunk = createApiThunk('orders/getOrders', async (params) => (await ApiRequests.getOrders(params)).data);
export const getOrderStatsAsyncThunk = createApiThunk('orders/getOrderStats', async () => (await ApiRequests.getOrderStats()).data, { silent: true });
export const getOrderAsyncThunk = createApiThunk('orders/getOrder', async (id) => (await ApiRequests.getOrder(id)).data, { silent: true });
export const getOrderActivityAsyncThunk = createApiThunk('orders/getOrderActivity', async (id) => (await ApiRequests.getOrderActivity(id)).data, { silent: true });

export const createOrderAsyncThunk = createApiThunk('orders/createOrder', async (body) => {
  const { data } = await ApiRequests.createOrder(body);
  withEmail(data, `Order ${data.reference} recorded`, 'confirmation emailed');
  return data;
});

export const updateOrderAsyncThunk = createApiThunk('orders/updateOrder', async ({ id, silent, ...body }) => {
  const { data } = await ApiRequests.updateOrder(id, body);
  if (!silent) toast.success('Order updated');
  return data;
});

export const setOrderStatusAsyncThunk = createApiThunk('orders/setOrderStatus', async ({ id, label, ...body }) => {
  const { data } = await ApiRequests.setOrderStatus(id, body);
  withEmail(data, `${data.reference} marked ${label || body.status}`, 'customer emailed');
  return data;
});

export const updateOrderPaymentAsyncThunk = createApiThunk('orders/updateOrderPayment', async ({ id, ...body }) => {
  const { data } = await ApiRequests.updateOrderPayment(id, body);
  toast.success('Payment updated');
  return data;
});

export const addShipmentAsyncThunk = createApiThunk('orders/addShipment', async ({ id, ...body }) => {
  const { data } = await ApiRequests.addShipment(id, body);
  withEmail(data, 'Shipment added', 'tracking emailed to the customer');
  return data;
});

export const updateShipmentAsyncThunk = createApiThunk('orders/updateShipment', async ({ id, shipmentId, ...body }) => {
  const { data } = await ApiRequests.updateShipment(id, shipmentId, body);
  withEmail(data, 'Shipment updated', 'tracking emailed to the customer');
  return data;
});

export const deleteShipmentAsyncThunk = createApiThunk('orders/deleteShipment', async ({ id, shipmentId }) => {
  const { data } = await ApiRequests.deleteShipment(id, shipmentId);
  toast.success('Shipment removed');
  return data;
});

export const deleteOrderAsyncThunk = createApiThunk('orders/deleteOrder', async (id) => {
  await ApiRequests.deleteOrder(id);
  toast.success('Order deleted');
  return id;
});

const emptyPage = { results: [], page: 1, limit: 25, totalPages: 0, totalResults: 0 };
const RECORD_THUNKS = [getOrderAsyncThunk, createOrderAsyncThunk, updateOrderAsyncThunk, setOrderStatusAsyncThunk, updateOrderPaymentAsyncThunk, addShipmentAsyncThunk, updateShipmentAsyncThunk, deleteShipmentAsyncThunk];

const orderSlice = createSlice({
  name: 'orders',
  initialState: { list: emptyPage, stats: null, current: null, activity: [], ...thunkStatusState },
  reducers: {
    clearCurrentOrder: (state) => {
      state.current = null;
      state.activity = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getOrdersAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = payload;
      })
      .addCase(getOrderStatsAsyncThunk.fulfilled, (state, { payload }) => {
        state.stats = payload;
      })
      .addCase(getOrderActivityAsyncThunk.fulfilled, (state, { payload }) => {
        state.activity = payload.results;
      })
      .addCase(deleteOrderAsyncThunk.fulfilled, (state, { payload }) => {
        state.list.results = state.list.results.filter((o) => o.id !== payload);
        if (state.current?.id === payload) state.current = null;
      })
      .addMatcher(
        (a) => RECORD_THUNKS.some((t) => t.fulfilled.match(a)),
        (state, { payload }) => {
          const { emailed, shipmentId, ...order } = payload; // eslint-disable-line no-unused-vars
          state.current = order;
          state.list.results = state.list.results.map((o) => (o.id === order.id ? { ...o, ...order } : o));
        }
      );
    addThunkStatusMatchers(builder, 'orders');
  },
});

export const { clearCurrentOrder } = orderSlice.actions;
export default orderSlice.reducer;
