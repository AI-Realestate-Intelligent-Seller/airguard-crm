import { useState } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { makeStore } from '@/test/fixtures';
import { ApiRequests } from '@/service/ApiRequests';
import articles, { getArticlesAsyncThunk, updateArticleAsyncThunk } from '@/redux/pagesSlices/articleSlice';
import { articleState, measure, publishBlockers } from './articleUtils';
import { renderMarkdown } from './components/Markdown';
import TagInput from './components/TagInput';
import MarkdownEditor from './components/MarkdownEditor';
import ArticleEditorPage from './ArticleEditorPage';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/service/ApiRequests', () => ({
  ApiRequests: { getArticleTags: vi.fn(), createArticle: vi.fn(), updateArticle: vi.fn() },
}));

describe('article helpers', () => {
  test('reading time and word count ignore Markdown syntax', () => {
    expect(measure('# Hi there\n\n**bold** [link text](https://x.y/z) ![img](a.png)').wordCount).toBe(5);
    expect(measure(Array(1100).fill('word').join(' ')).readingMinutes).toBe(5);
    expect(measure('')).toEqual({ wordCount: 0, readingMinutes: 0 });
  });

  test('state: live, scheduled, draft, archived', () => {
    const past = new Date(Date.now() - 1e6).toISOString();
    const future = new Date(Date.now() + 1e6).toISOString();
    expect(articleState({ status: 'published', publishedAt: past })).toBe('live');
    expect(articleState({ status: 'published', publishedAt: future })).toBe('scheduled');
    expect(articleState({ status: 'draft' })).toBe('draft');
    expect(articleState({ status: 'archived' })).toBe('archived');
  });

  test('publish blockers use content, or wordCount on list rows', () => {
    expect(publishBlockers({ excerpt: '', content: '' })).toEqual(['a summary', 'some content']);
    expect(publishBlockers({ excerpt: 'x', wordCount: 12 })).toEqual([]);
  });

  test('rendered Markdown is sanitized and uploaded images resolve against the API', () => {
    const html = renderMarkdown('## Title\n\n<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">\n\n![cover](/api/v1/media/abc)');
    expect(html).toContain('<h2');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
    expect(html).toContain('src="/api/v1/media/abc"');
  });
});

describe('TagInput', () => {
  function Harness() {
    const [tags, setTags] = useState(['air']);
    return (
      <>
        <TagInput value={tags} onChange={setTags} suggestions={[{ tag: 'dentistry', count: 3 }]} />
        <output>{tags.join('|')}</output>
      </>
    );
  }

  test('adds normalized tags, skips duplicates, removes with Backspace, offers suggestions', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const box = screen.getByRole('textbox');
    await user.type(box, '  Clean   Air {Enter}');
    await user.type(box, 'AIR{Enter}');
    expect(document.querySelector('output')).toHaveTextContent('air|clean air');
    await user.click(screen.getByRole('button', { name: 'dentistry' }));
    expect(document.querySelector('output')).toHaveTextContent('air|clean air|dentistry');
    await user.type(box, '{Backspace}');
    expect(document.querySelector('output')).toHaveTextContent('air|clean air');
  });
});

describe('articleSlice', () => {
  test('stores the page and counts; a saved article updates the row without its body', () => {
    let s = articles(undefined, getArticlesAsyncThunk.fulfilled({ results: [{ id: 'a1', title: 'Old' }], page: 1, limit: 25, totalPages: 1, totalResults: 1, stats: { total: 1 } }, 'r'));
    expect(s.stats).toEqual({ total: 1 });
    expect(s.list.totalResults).toBe(1);
    s = articles(s, updateArticleAsyncThunk.fulfilled({ id: 'a1', title: 'New', content: 'long body', cover: {} }, 'r', { id: 'a1', title: 'New' }));
    expect(s.list.results[0]).toEqual({ id: 'a1', title: 'New' });
  });
});

describe('ArticleEditorPage', () => {
  beforeEach(() => {
    vi.mocked(ApiRequests.getArticleTags).mockResolvedValue({ data: [] });
    vi.mocked(ApiRequests.createArticle).mockReset();
  });

  const setup = () => {
    const user = userEvent.setup();
    render(
      <Provider store={makeStore()}>
        <MemoryRouter initialEntries={['/articles/new']}>
          <Routes>
            <Route path="/articles/new" element={<ArticleEditorPage />} />
            <Route path="/articles/:articleId/edit" element={<p>editing page</p>} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );
    return user;
  };

  test('needs a title; saves a draft with only the fields that were filled in', async () => {
    vi.mocked(ApiRequests.createArticle).mockImplementation(async (body) => ({ data: { id: 'a-new', status: 'draft', tags: [], ...body } }));
    const user = setup();

    await user.click(screen.getByRole('button', { name: /save draft/i }));
    expect(screen.getByText('Give the article a title')).toBeInTheDocument();
    expect(ApiRequests.createArticle).not.toHaveBeenCalled();

    await user.type(screen.getByPlaceholderText(/clear, specific headline/i), 'Clean air in clinics');
    await user.type(screen.getByPlaceholderText(/what will readers learn/i), 'Why filtration matters.');
    await user.type(screen.getByPlaceholderText(/start writing/i), 'Some **useful** words here.');
    expect(screen.getByText(/4 words · 1 min read/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /save draft/i }));
    expect(ApiRequests.createArticle).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Clean air in clinics', excerpt: 'Why filtration matters.', content: 'Some **useful** words here.', category: 'news', tags: [] })
    );
    const [sent] = ApiRequests.createArticle.mock.calls[0];
    expect(sent.slug).toBeUndefined(); // generated by the API
    expect(sent).not.toHaveProperty('authorId');
    expect(sent).not.toHaveProperty('featured');
    expect(await screen.findByText('editing page')).toBeInTheDocument();
  });

  test('publishing asks for a summary and content first', async () => {
    const user = setup();
    await user.type(screen.getByPlaceholderText(/clear, specific headline/i), 'Short');
    await user.click(screen.getByRole('button', { name: /publish/i }));
    expect(screen.getByText('A summary is needed to publish')).toBeInTheDocument();
    expect(screen.getByText('Write the article before publishing')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  test('cover image sits under the summary; Preview shows the unsaved article as readers see it', async () => {
    const user = setup();
    const summary = screen.getByPlaceholderText(/what will readers learn/i);
    const cover = screen.getByRole('region', { name: 'Cover image' });
    const content = screen.getByPlaceholderText(/start writing/i);
    expect(summary.compareDocumentPosition(cover) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(cover.compareDocumentPosition(content) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.type(screen.getByPlaceholderText(/clear, specific headline/i), 'Clean air in clinics');
    await user.type(summary, 'Why filtration matters.');
    await user.type(content, '## Why{enter}{enter}Some ~~old~~ words.');

    // Preview comes before Save draft in the header
    const header = screen.getByRole('button', { name: /^preview$/i }).parentElement;
    const names = within(header).getAllByRole('button').map((b) => b.textContent.trim());
    expect(names.indexOf('Preview')).toBeLessThan(names.indexOf('Save draft'));

    await user.click(screen.getByRole('button', { name: /^preview$/i }));
    const preview = screen.getByTestId('article-preview');
    expect(within(preview).getByRole('heading', { level: 1, name: 'Clean air in clinics' })).toBeInTheDocument();
    expect(within(preview).getByText('Why filtration matters.')).toBeInTheDocument();
    expect(within(preview).getByRole('heading', { level: 2, name: 'Why' })).toBeInTheDocument();
    expect(preview.querySelector('del')).toHaveTextContent('old');

    await user.click(screen.getByRole('radio', { name: /phone/i }));
    expect(screen.getByTestId('article-preview').className).toContain('max-w-[390px]');
    await user.click(screen.getByRole('button', { name: /back to editing/i }));
    expect(screen.queryByTestId('article-preview')).not.toBeInTheDocument();
    expect(ApiRequests.createArticle).not.toHaveBeenCalled();
  });
});

describe('MarkdownEditor toolbar', () => {
  function Harness({ initial = '' }) {
    const [value, setValue] = useState(initial);
    return (
      <>
        <MarkdownEditor value={value} onChange={setValue} />
        <output data-testid="md">{value}</output>
      </>
    );
  }

  test('underline, strikethrough and highlight toggle; checklist, table and code block insert', async () => {
    const user = userEvent.setup();
    render(<Harness initial="hello" />);
    const box = screen.getByPlaceholderText(/start writing/i);
    const md = () => screen.getByTestId('md').textContent;
    // the toolbar restores its selection on the next frame; let that happen first
    const select = async (a, b) => {
      await new Promise((r) => requestAnimationFrame(r));
      box.focus();
      box.setSelectionRange(a, b);
    };

    await select(0, 5);
    await user.click(screen.getByRole('button', { name: /strikethrough/i }));
    expect(md()).toBe('~~hello~~');
    await select(2, 7);
    await user.click(screen.getByRole('button', { name: /strikethrough/i }));
    expect(md()).toBe('hello'); // toggled off

    await select(0, 5);
    await user.click(screen.getByRole('button', { name: /underline/i }));
    expect(md()).toBe('<u>hello</u>');
    await select(3, 8);
    await user.click(screen.getByRole('button', { name: /underline/i }));
    expect(md()).toBe('hello');

    await select(0, 5);
    await user.click(screen.getByRole('button', { name: /checklist/i }));
    expect(md()).toBe('- [ ] hello');
    await user.click(screen.getByRole('button', { name: /checklist/i }));
    expect(md()).toBe('hello');

    await select(5, 5);
    await user.click(screen.getByRole('button', { name: /^table$/i }));
    expect(md()).toContain('hello\n\n| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |');
    await select(md().length, md().length); // the table selects "Column 1"; put the cursor at the end
    await user.click(screen.getByRole('button', { name: /code block/i }));
    expect(md()).toContain('```\ncode\n```');

    const html = renderMarkdown('- [ ] todo\n- [x] done\n\n<mark>hi</mark> <u>u</u> ~~s~~');
    expect(html).toContain('class="task-box"');
    expect(html).toContain('class="task-box is-checked"');
    expect(html).toContain('<mark>hi</mark>');
    expect(html).toContain('<del>s</del>');
    expect(html).not.toContain('<input');
  });
});
