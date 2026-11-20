/** Helpers shared by the article pages. */

const WORDS_PER_MINUTE = 220;

/** Mirrors the API's estimate (backend article.service measure). */
export const measure = (content) => {
  const text = String(content || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~|-]+/g, ' ');
  const wordCount = (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) || []).length;
  return { wordCount, readingMinutes: wordCount ? Math.max(1, Math.round(wordCount / WORDS_PER_MINUTE)) : 0 };
};

export const slugify = (t = '') =>
  t
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 150);

/** Website path of an article. */
export const articlePath = (slug) => `/articles/${slug || '…'}`;

/** draft | live | scheduled | archived — what an editor cares about. */
export const articleState = (a) => {
  if (!a) return 'draft';
  if (a.status === 'published') return a.scheduled || (a.publishedAt && new Date(a.publishedAt) > new Date()) ? 'scheduled' : 'live';
  return a.status;
};

export const STATE_META = {
  live: { label: 'Live', tone: 'success' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  draft: { label: 'Draft', tone: 'neutral' },
  archived: { label: 'Archived', tone: 'warning' },
};

/** What still blocks publishing (mirrors the API rule). List rows carry wordCount instead of content. */
export const publishBlockers = (a) => {
  const words = a?.content !== undefined ? measure(a.content).wordCount : a?.wordCount;
  return [!a?.excerpt?.trim() && 'a summary', !words && 'some content'].filter(Boolean);
};

export const SEO_TITLE_MAX = 70;
export const SEO_DESCRIPTION_MAX = 160;
export const EXCERPT_MAX = 500;
export const MAX_TAGS = 10;
