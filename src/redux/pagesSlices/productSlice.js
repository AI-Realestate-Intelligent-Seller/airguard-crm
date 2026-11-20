import { createSlice } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

/** The whole catalog fits one request (a few dozen SKUs), so the list is filtered client-side. */
export const getProductsAsyncThunk = createApiThunk('products/getProducts', async (params) => (await ApiRequests.getProducts({ limit: 100, ...params })).data);
export const getProductAsyncThunk = createApiThunk('products/getProduct', async (id) => (await ApiRequests.getProduct(id)).data);
export const getProductActivityAsyncThunk = createApiThunk('products/getProductActivity', async (id) => (await ApiRequests.getProductActivity(id)).data, { silent: true });
export const getBrandsAsyncThunk = createApiThunk('products/getBrands', async () => (await ApiRequests.getBrands()).data);

export const createProductAsyncThunk = createApiThunk('products/createProduct', async (body) => {
  const { data } = await ApiRequests.createProduct(body);
  toast.success(`“${data.name}” saved as a draft`);
  return data;
});

export const updateProductAsyncThunk = createApiThunk('products/updateProduct', async ({ id, silent, ...body }) => {
  const { data } = await ApiRequests.updateProduct(id, body);
  if (!silent) toast.success('Changes saved');
  return data;
});

const statusToasts = { published: 'is live on the website', draft: 'was unpublished', archived: 'was archived' };
export const setProductStatusAsyncThunk = createApiThunk('products/setProductStatus', async ({ id, status }) => {
  const { data } = await ApiRequests.setProductStatus(id, status);
  toast.success(`“${data.name}” ${statusToasts[status]}`);
  return data;
});

export const reorderProductsAsyncThunk = createApiThunk('products/reorderProducts', async ({ brandId, ids }) => (await ApiRequests.reorderProducts(brandId, ids)).data);

export const deleteProductAsyncThunk = createApiThunk('products/deleteProduct', async (id) => {
  await ApiRequests.deleteProduct(id);
  toast.success('Product deleted');
  return id;
});

export const updateBrandAsyncThunk = createApiThunk('products/updateBrand', async ({ id, ...body }) => {
  const { data } = await ApiRequests.updateBrand(id, body);
  toast.success(`${data.name} saved`);
  return data;
});

const productSlice = createSlice({
  name: 'products',
  initialState: { list: [], stats: null, brands: [], current: null, activity: [], loaded: false, ...thunkStatusState },
  reducers: {
    /** Optimistic reorder while dragging: `from`/`to` are positions within one brand's products. */
    moveProduct: (state, { payload: { brandId, from, to } }) => {
      const items = state.list.filter((p) => p.brandId === brandId).sort((a, b) => a.sortOrder - b.sortOrder);
      const [item] = items.splice(from, 1);
      items.splice(to, 0, item);
      const order = new Map(items.map((p, i) => [p.id, i]));
      state.list.forEach((p) => {
        if (order.has(p.id)) p.sortOrder = order.get(p.id);
      });
    },
  },
  extraReducers: (builder) => {
    const upsert = (state, product) => {
      state.list = state.list.some((p) => p.id === product.id) ? state.list.map((p) => (p.id === product.id ? product : p)) : [...state.list, product];
      if (state.current?.id === product.id || !state.current) state.current = product;
    };
    builder
      .addCase(getProductsAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = payload.results;
        state.stats = payload.stats;
        state.loaded = true;
      })
      .addCase(getProductAsyncThunk.pending, (state, { meta }) => {
        if (state.current?.id !== meta.arg) state.current = null;
      })
      .addCase(getProductAsyncThunk.fulfilled, (state, { payload }) => {
        state.current = payload;
      })
      .addCase(getProductActivityAsyncThunk.pending, (state) => {
        state.activity = [];
      })
      .addCase(getProductActivityAsyncThunk.fulfilled, (state, { payload }) => {
        state.activity = payload.results;
      })
      .addCase(getBrandsAsyncThunk.fulfilled, (state, { payload }) => {
        state.brands = payload;
      })
      .addCase(updateBrandAsyncThunk.fulfilled, (state, { payload }) => {
        state.brands = state.brands.map((b) => (b.id === payload.id ? { ...b, ...payload } : b));
      })
      .addCase(reorderProductsAsyncThunk.fulfilled, (state, { payload }) => {
        const order = new Map(payload.results.map((p) => [p.id, p.sortOrder]));
        state.list = state.list.map((p) => (order.has(p.id) ? { ...p, sortOrder: order.get(p.id) } : p));
      })
      .addCase(deleteProductAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = state.list.filter((p) => p.id !== payload);
        if (state.current?.id === payload) state.current = null;
      })
      .addMatcher(
        (a) => [createProductAsyncThunk, updateProductAsyncThunk, setProductStatusAsyncThunk].some((t) => t.fulfilled.match(a)),
        (state, { payload }) => upsert(state, payload)
      );
    addThunkStatusMatchers(builder, 'products');
  },
});

export const { moveProduct } = productSlice.actions;
export default productSlice.reducer;
