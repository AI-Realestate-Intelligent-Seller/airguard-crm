import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, FileText, History, Info, MoreHorizontal, Pencil, Search, Send, Undo2 } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, CopyButton, DescriptionList, Dropdown, EmptyState, IconButton, PageHeader, Skeleton } from '@/components/ui';
import { RecordTimeline, personName } from '@/components/records';
import { getArticleActivityAsyncThunk, getArticleAsyncThunk } from '@/redux/pagesSlices/articleSlice';
import { useOptions, optionLabel } from '@/hooks/useOptions';
import { formatDate, formatDateTime, formatSlot } from '@/utils/format';
import { articlePath, articleState, publishBlockers } from './articleUtils';
import { ArticleStatus, SearchPreview } from './components/ArticleBits';
import ArticleReader from './components/ArticleReader';
import { useArticleActions } from './components/useArticleActions';

export default function ArticleViewPage() {
  const { articleId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { current, activity, loadings, errors } = useSelector((s) => s.articles);
  const categories = useOptions('articleCategories');
  const article = current?.id === articleId ? current : null;

  const refresh = () => dispatch(getArticleActivityAsyncThunk(articleId));
  const { menu, dialogs, openPublish, confirmUnpublish, can } = useArticleActions({
    onDeleted: () => navigate('/articles', { replace: true }),
    onChanged: refresh,
  });

  useEffect(() => {
    dispatch(getArticleAsyncThunk(articleId));
    dispatch(getArticleActivityAsyncThunk(articleId));
  }, [dispatch, articleId]);

  if (!article) {
    return errors.getArticle && !loadings.getArticle ? (
      <EmptyState icon={Search} title="Article not found" description="It may have been deleted." action={<Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/articles')}>Back to articles</Button>} />
    ) : (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton className="h-[560px] rounded-2xl" />
        <Skeleton className="h-[560px] rounded-2xl" />
      </div>
    );
  }

  const state = articleState(article);
  const blockers = publishBlockers(article);

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Marketing' }, { label: 'Articles', to: '/articles' }, { label: article.title }]}
        title={article.title}
        description={<ArticleStatus article={article} />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {can.publish && (state === 'draft' || state === 'archived') && (
              <Button variant="secondary" icon={Send} onClick={() => openPublish(article)} disabled={blockers.length > 0} title={blockers.length ? `Add ${blockers.join(' and ')} first` : undefined}>
                Publish…
              </Button>
            )}
            {can.publish && state === 'live' && (
              <Button variant="secondary" icon={Undo2} onClick={() => confirmUnpublish(article)}>
                Unpublish
              </Button>
            )}
            {can.publish && state === 'scheduled' && (
              <Button variant="secondary" icon={CalendarClock} onClick={() => openPublish(article)}>
                Change schedule
              </Button>
            )}
            {can.update && (
              <Button variant="accent" icon={Pencil} onClick={() => navigate(`/articles/${article.id}/edit`)}>
                Edit
              </Button>
            )}
            <Dropdown label="More actions" trigger={<IconButton icon={MoreHorizontal} label="More actions" variant="secondary" />}>
              {menu(article, { view: false })}
            </Dropdown>
          </div>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ---- the article as readers see it ---- */}
        <Card as="article" className="min-w-0 animate-slide-up overflow-hidden">
          <ArticleReader
            article={article}
            category={optionLabel(categories, article.category)}
            dateLabel={article.publishedAt && state !== 'draft' ? formatDate(article.publishedAt) : 'Not published yet'}
            readingMinutes={article.readingMinutes}
            onTagClick={(t) => navigate(`/articles?q=${encodeURIComponent(t)}`)}
            empty={<EmptyState icon={FileText} title="No content yet" compact action={can.update && <Button variant="secondary" icon={Pencil} onClick={() => navigate(`/articles/${article.id}/edit`)}>Start writing</Button>} />}
          />
        </Card>

        {/* ---- details ---- */}
        <div className="space-y-5">
          <Card className="animate-slide-up">
            <CardHeader icon={Info} title="Details" />
            <CardBody>
              <DescriptionList
                columns={1}
                items={[
                  { label: state === 'scheduled' ? 'Goes live' : 'Published', value: article.publishedAt && state !== 'draft' ? formatSlot(article.publishedAt) : null },
                  {
                    label: 'Web address',
                    value: (
                      <span className="flex items-center gap-1">
                        <span className="truncate font-mono text-[12.5px]">{articlePath(article.slug)}</span>
                        <CopyButton value={articlePath(article.slug)} label="Copy web address" size="xs" />
                      </span>
                    ),
                  },
                  { label: 'Length', value: article.wordCount ? `${article.wordCount.toLocaleString()} words · ${article.readingMinutes} min read` : null },
                  { label: 'Created', value: `${formatDateTime(article.createdAt)}${article.createdBy ? ` · ${personName(article.createdBy)}` : ''}` },
                  { label: 'Last edited', value: `${formatDateTime(article.updatedAt)}${article.updatedBy ? ` · ${personName(article.updatedBy)}` : ''}` },
                ]}
              />
            </CardBody>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader icon={Search} title="Search preview" />
            <CardBody>
              <SearchPreview form={article} />
            </CardBody>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader icon={History} title="History" />
            <CardBody>
              <RecordTimeline items={activity} loading={loadings.getArticleActivity && !activity.length} />
            </CardBody>
          </Card>
        </div>
      </div>

      {dialogs}
    </div>
  );
}
