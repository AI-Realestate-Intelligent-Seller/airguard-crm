import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Archive, CalendarClock, FilePen, FilePlus2, Globe, MoreHorizontal, Newspaper, SearchX } from 'lucide-react';
import { Button, Card, DataTable, Dropdown, EmptyState, IconButton, PageHeader, Pagination, SearchInput, SegmentedControl, Select, StatCard } from '@/components/ui';
import { getArticlesAsyncThunk } from '@/redux/pagesSlices/articleSlice';
import { usePermission } from '@/hooks/usePermission';
import { useOptions, optionLabel } from '@/hooks/useOptions';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatDate, formatSlot, relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import { articleState } from './articleUtils';
import { ArticleCover, ArticleStatus } from './components/ArticleBits';
import { useArticleActions } from './components/useArticleActions';

const DEFAULTS = { q: '', status: '', category: '', sort: 'updatedAt:desc', page: '1', limit: '25' };

export default function ArticlesPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { list, stats, loaded, loadings } = useSelector((s) => s.articles);
  const categories = useOptions('articleCategories');
  const canCreate = usePermission('articles:create');
  const [filters, setFilters] = useUrlFilters(DEFAULTS);
  const [search, setSearch] = useState(filters.q);
  const debounced = useDebouncedValue(search, 300);

  const load = useCallback(
    () =>
      dispatch(
        getArticlesAsyncThunk({
          ...(filters.q && { search: filters.q }),
          ...(filters.status && { status: filters.status }),
          ...(filters.category && { category: filters.category }),
          sortBy: filters.sort,
          page: Number(filters.page),
          limit: Number(filters.limit),
        })
      ),
    [dispatch, filters.q, filters.status, filters.category, filters.sort, filters.page, filters.limit]
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (debounced !== filters.q) setFilters({ q: debounced });
  }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  // status changes move rows between filters and change the counts → reload
  const { menu, dialogs } = useArticleActions({ onDeleted: load, onChanged: load });

  const filtered = !!(filters.q || filters.status || filters.category);
  const clear = () => {
    setSearch('');
    setFilters({ q: '', status: '', category: '' });
  };

  const columns = [
    {
      key: 'title',
      header: 'Article',
      sortable: true,
      cell: (a) => (
        <div className="flex min-w-0 items-center gap-3">
          <ArticleCover article={a} className="w-24 shrink-0" rounded="rounded-md" />
          <div className="min-w-0">
            <p className="line-clamp-1 font-medium text-ink">{a.title}</p>
            <p className="line-clamp-1 text-[12.5px] text-muted">{a.excerpt || <span className="italic">No summary yet</span>}</p>
            {a.tags?.length > 0 && (
              <p className="mt-0.5 line-clamp-1 text-[11.5px] text-brand-600">
                {a.tags.slice(0, 4).map((t) => `#${t}`).join('  ')}
                {a.tags.length > 4 && <span className="text-subtle"> +{a.tags.length - 4}</span>}
              </p>
            )}
          </div>
        </div>
      ),
    },
    { key: 'category', header: 'Category', sortable: true, cell: (a) => <span className="whitespace-nowrap text-navy-700">{optionLabel(categories, a.category)}</span> },
    { key: 'status', header: 'Status', sortable: true, cell: (a) => <ArticleStatus article={a} size="sm" /> },
    {
      key: 'publishedAt',
      header: 'Published',
      sortable: true,
      cell: (a) => {
        const state = articleState(a);
        if (!a.publishedAt || state === 'draft') return <span className="text-subtle">—</span>;
        return (
          <span className={cn('whitespace-nowrap', state === 'scheduled' ? 'font-medium text-brand-700' : 'text-navy-700')} title={formatSlot(a.publishedAt)}>
            {state === 'scheduled' ? formatSlot(a.publishedAt) : formatDate(a.publishedAt)}
          </span>
        );
      },
    },
    { key: 'readingMinutes', header: 'Read', sortable: true, align: 'right', cell: (a) => <span className="text-navy-700 tabular">{a.readingMinutes ? `${a.readingMinutes} min` : '—'}</span> },
    {
      key: 'updatedAt',
      header: 'Edited',
      sortable: true,
      cell: (a) => (
        <span className="whitespace-nowrap text-muted" title={a.updatedBy ? `by ${a.updatedBy.firstName}` : undefined}>
          {relativeTime(a.updatedAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (a) => (
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
        <div className="flex items-center justify-end gap-0.5" onClick={(e) => e.stopPropagation()}>
          <Dropdown label={`Actions for ${a.title}`} trigger={<IconButton icon={MoreHorizontal} label={`Actions for ${a.title}`} size="sm" />}>
            {menu(a)}
          </Dropdown>
        </div>
      ),
    },
  ];

  const statTile = (key, label, icon, hint, accent, filter) => (
    <StatCard
      label={label}
      value={stats?.[key] ?? '–'}
      icon={icon}
      hint={hint}
      accent={accent}
      loading={!loaded}
      onClick={() => setFilters(filter)}
      active={Object.entries(filter).every(([k, v]) => filters[k] === v) && !filters.q && !filters.category}
    />
  );

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Marketing' }, { label: 'Articles' }]}
        title="Articles"
        description="News, guides and stories for the AirGuard website."
        actions={
          canCreate && (
            <Button variant="accent" icon={FilePlus2} onClick={() => navigate('/articles/new')}>
              New article
            </Button>
          )
        }
      />

      <div className="mb-5 grid animate-slide-up grid-cols-2 gap-3 lg:grid-cols-4">
        {statTile('published', 'Live on the website', Globe, 'Visible to everyone', 'navy', { status: 'published' })}
        {statTile('scheduled', 'Scheduled', CalendarClock, 'Go live automatically', 'mist', { status: 'scheduled' })}
        {statTile('draft', 'Drafts', FilePen, 'Not on the website yet', 'mist', { status: 'draft' })}
        {statTile('archived', 'Archived', Archive, 'Kept out of the website', 'mist', { status: 'archived' })}
      </div>

      <Card className="animate-slide-up">
        <div className="flex flex-col gap-3 border-b border-line px-5 py-3 xl:flex-row xl:items-center">
          <SegmentedControl
            size="sm"
            aria-label="Status"
            value={filters.status}
            onChange={(v) => setFilters({ status: v })}
            items={[
              { value: '', label: 'All', count: stats?.total },
              { value: 'published', label: 'Live', count: stats?.published },
              { value: 'scheduled', label: 'Scheduled', count: stats?.scheduled },
              { value: 'draft', label: 'Drafts', count: stats?.draft },
              { value: 'archived', label: 'Archived', count: stats?.archived },
            ]}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center xl:justify-end">
            <Select
              size="sm"
              aria-label="Category"
              className="sm:w-52"
              value={filters.category}
              onChange={(v) => setFilters({ category: v })}
              options={[{ value: '', label: 'All categories' }, ...categories]}
            />
            <div className="min-w-0 sm:w-72">
              <SearchInput value={search} onChange={setSearch} placeholder="Search title, summary or tag…" aria-label="Search articles" />
            </div>
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={list.results}
          loading={loadings.getArticles}
          sort={filters.sort}
          onSortChange={(sort) => setFilters({ sort }, { resetPage: false })}
          onRowClick={(a) => navigate(`/articles/${a.id}`)}
          empty={
            filtered ? (
              <EmptyState icon={SearchX} title="No articles match" compact action={<Button variant="secondary" onClick={clear}>Clear filters</Button>} />
            ) : (
              <EmptyState
                icon={Newspaper}
                title="No articles yet"
                description="Write news, guides and stories, then publish them to the website."
                action={canCreate && <Button variant="accent" icon={FilePlus2} onClick={() => navigate('/articles/new')}>Write the first article</Button>}
              />
            )
          }
        />
        <Pagination {...list} pageSizes={[10, 25, 50]} onPageChange={(page) => setFilters({ page }, { resetPage: false })} onLimitChange={(limit) => setFilters({ limit })} />
      </Card>

      {dialogs}
    </div>
  );
}
