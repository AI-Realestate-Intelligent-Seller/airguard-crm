import { createSlice } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

export const getBooksAsyncThunk = createApiThunk('books/getBooks', async (params) => (await ApiRequests.getBooks(params)).data);
export const getBookActivityAsyncThunk = createApiThunk('books/getBookActivity', async (id) => (await ApiRequests.getBookActivity(id)).data, { silent: true });

export const createBookAsyncThunk = createApiThunk('books/createBook', async (body) => {
  const { data } = await ApiRequests.createBook(body);
  toast.success(`“${data.title}” saved as a draft`);
  return data;
});

export const updateBookAsyncThunk = createApiThunk('books/updateBook', async ({ id, ...body }) => {
  const { data } = await ApiRequests.updateBook(id, body);
  toast.success('Changes saved');
  return data;
});

const statusToasts = { published: 'is live on the website', draft: 'was unpublished', archived: 'was archived' };
export const setBookStatusAsyncThunk = createApiThunk('books/setBookStatus', async ({ id, status }) => {
  const { data } = await ApiRequests.setBookStatus(id, status);
  toast.success(`“${data.title}” ${statusToasts[status]}`);
  return data;
});

export const reorderBooksAsyncThunk = createApiThunk('books/reorderBooks', async (ids) => (await ApiRequests.reorderBooks(ids)).data);

export const deleteBookAsyncThunk = createApiThunk('books/deleteBook', async (id) => {
  await ApiRequests.deleteBook(id);
  toast.success('Book deleted');
  return id;
});

const bookSlice = createSlice({
  name: 'books',
  initialState: { list: [], stats: null, activity: [], loaded: false, ...thunkStatusState },
  reducers: {
    /** Optimistic reorder while dragging. */
    moveBook: (state, { payload: { from, to } }) => {
      const [item] = state.list.splice(from, 1);
      state.list.splice(to, 0, item);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getBooksAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = payload.results;
        state.stats = payload.stats;
        state.loaded = true;
      })
      .addCase(getBookActivityAsyncThunk.fulfilled, (state, { payload }) => {
        state.activity = payload.results;
      })
      .addCase(reorderBooksAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = payload.results;
      })
      .addCase(deleteBookAsyncThunk.fulfilled, (state, { payload }) => {
        state.list = state.list.filter((b) => b.id !== payload);
      })
      .addMatcher(
        (a) => [updateBookAsyncThunk, setBookStatusAsyncThunk].some((t) => t.fulfilled.match(a)),
        (state, { payload }) => {
          state.list = state.list.map((b) => (b.id === payload.id ? payload : b));
        }
      );
    addThunkStatusMatchers(builder, 'books');
  },
});

export const { moveBook } = bookSlice.actions;
export default bookSlice.reducer;
