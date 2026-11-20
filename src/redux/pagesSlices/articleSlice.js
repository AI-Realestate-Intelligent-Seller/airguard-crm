import { createSlice } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

export const getArticlesAsyncThunk = createApiThunk('articles/getArticles', async (params) => (await ApiRequests.getArticles(params)).data);
export const getArticleAsyncThunk = createApiThunk('articles/getArticle', async (id) => (await ApiRequests.getArticle(id)).data);
export const getArticleTagsAsyncThunk = createApiThunk('articles/getArticleTags', async () => (await ApiRequests.getArticleTags()).data, { silent: true });
export const getArticleActivityAsyncThunk = createApiThunk('articles/getArticleActivity', async (id) => (await ApiRequests.getArticleActivity(id)).data, { silent: true });

export const createArticleAsyncThunk = createApiThunk('articles/createArticle', async ({ silent, ...body }) => {
  const { data } = await ApiRequests.createArticle(body);
  if (!silent) toast.success(`“${data.title}” saved as a draft`);
  return data;
});

export const updateArticleAsyncThunk = createApiThunk('articles/updateArticle', async ({ id, silent, ...body }) => {
  const { data } = await ApiRequests.updateArticle(id, body);
  if (!silent) toast.success('Changes saved');
  return data;
});

/** status: published (optionally with a future publishedAt = scheduled) | draft | archived */
export const setArticleStatusAsyncThunk = createApiThunk('articles/setArticleStatus', async ({ id, status, publishedAt }) => {
  const { data } = await ApiRequests.setArticleStatus(id, { status, ...(publishedAt && { publishedAt }) });
  const message = data.scheduled
    ? `“${data.title}” is scheduled for ${new Date(data.publishedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`
    : { published: `“${data.title}” is live on the website`, draft: `“${data.title}” was unpublished`, archived: `“${data.title}” was archived` }[status];
  toast.success(message);
  return data;
});

export const deleteArticleAsyncThunk = createApiThunk('articles/deleteArticle', async (id) => {
  await ApiRequests.deleteArticle(id);
  toast.success('Article deleted');
  return id;
});

const emptyPage = { results: [], page: 1, limit: 25, totalPages: 0, totalResults: 0 };

/** Listing rows don't carry `content`; keep it out when a full article replaces a row. */
const asRow = ({ content, cover, createdBy, ...row }) => row;

const articleSlice = createSlice({
  name: 'articles',
  initialState: { list: emptyPage, stats: null, current: null, activity: [], tags: [], loaded: false, ...thunkStatusState },
  reducers: {
    clearCurrentArticle: (state) => {
      state.current = null;
      state.activity = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getArticlesAsyncThunk.fulfilled, (state, { payload: { stats, ...page } }) => {
        state.list = page;
        state.stats = stats;
        state.loaded = true;
      })
      .addCase(getArticleAsyncThunk.pending, (state, { meta }) => {
        if (state.current?.id !== meta.arg) state.current = null;
      })
      .addCase(getArticleAsyncThunk.fulfilled, (state, { payload }) => {
        state.current = payload;
      })
      .addCase(getArticleTagsAsyncThunk.fulfilled, (state, { payload }) => {
        state.tags = payload;
      })
      .addCase(getArticleActivityAsyncThunk.fulfilled, (state, { payload }) => {
        state.activity = payload.results;
      })
      .addCase(createArticleAsyncThunk.fulfilled, (state, { payload }) => {
        state.current = payload;
      })
      .addCase(deleteArticleAsyncThunk.fulfilled, (state, { payload }) => {
        state.list.results = state.list.results.filter((a) => a.id !== payload);
        state.list.totalResults = Math.max(0, state.list.totalResults - 1);
        if (state.current?.id === payload) state.current = null;
      })
      .addMatcher(
        (a) => [updateArticleAsyncThunk, setArticleStatusAsyncThunk].some((t) => t.fulfilled.match(a)),
        (state, { payload }) => {
          state.list.results = state.list.results.map((a) => (a.id === payload.id ? asRow(payload) : a));
          if (state.current?.id === payload.id) state.current = payload;
        }
      );
    addThunkStatusMatchers(builder, 'articles');
  },
});

export const { clearCurrentArticle } = articleSlice.actions;
export default articleSlice.reducer;
