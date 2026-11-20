import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Archive, CalendarClock, Eye, Globe, Pencil, Trash2, Undo2 } from 'lucide-react';
import { ConfirmDialog, DropdownItem, DropdownSeparator } from '@/components/ui';
import { usePermission } from '@/hooks/usePermission';
import { deleteArticleAsyncThunk, setArticleStatusAsyncThunk } from '@/redux/pagesSlices/articleSlice';
import { articleState, publishBlockers } from '../articleUtils';
import PublishDialog from './PublishDialog';

/**
 * Row / page actions for an article: view, edit, publish or schedule, unpublish,
 * archive, delete. Returns menu items for a <Dropdown> and the dialogs to render once.
 */
export function useArticleActions({ onDeleted, onChanged } = {}) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const loadings = useSelector((s) => s.articles.loadings);
  const can = {
    update: usePermission('articles:update'),
    publish: usePermission('articles:publish'),
    delete: usePermission('articles:delete'),
  };
  const [confirm, setConfirm] = useState(null); // { type, article }
  const [publishing, setPublishing] = useState(null);

  const done = (r) => {
    if (!r.error) onChanged?.(r.payload);
    return r;
  };
  const setStatus = async (a, status) => done(await dispatch(setArticleStatusAsyncThunk({ id: a.id, status })));

  const menu = (a, { view = true } = {}) => {
    const state = articleState(a);
    const items = [];
    if (view) items.push(<DropdownItem key="view" icon={Eye} onSelect={() => navigate(`/articles/${a.id}`)}>View</DropdownItem>);
    if (can.update) items.push(<DropdownItem key="edit" icon={Pencil} onSelect={() => navigate(`/articles/${a.id}/edit`)}>Edit</DropdownItem>);
    if (can.publish) {
      const blockers = publishBlockers(a);
      if (state === 'draft' || state === 'archived') {
        items.push(
          <DropdownItem key="pub" icon={Globe} disabled={blockers.length > 0} description={blockers.length ? `Add ${blockers.join(' and ')} first` : undefined} onSelect={() => setPublishing(a)}>
            Publish…
          </DropdownItem>
        );
      }
      if (state === 'scheduled') items.push(<DropdownItem key="resched" icon={CalendarClock} onSelect={() => setPublishing(a)}>Change publish time…</DropdownItem>);
      if (state === 'live' || state === 'scheduled') items.push(<DropdownItem key="unpub" icon={Undo2} onSelect={() => setConfirm({ type: 'unpublish', article: a })}>Unpublish</DropdownItem>);
      if (state !== 'archived') items.push(<DropdownItem key="arch" icon={Archive} onSelect={() => setStatus(a, 'archived')}>Archive</DropdownItem>);
    }
    if (can.delete && a.status !== 'published') {
      items.push(<DropdownSeparator key="sep" />, <DropdownItem key="del" icon={Trash2} danger onSelect={() => setConfirm({ type: 'delete', article: a })}>Delete</DropdownItem>);
    }
    return items;
  };

  const dialogs = (
    <>
      <PublishDialog open={!!publishing} article={publishing} onClose={() => setPublishing(null)} onPublished={(a) => onChanged?.(a)} />
      <ConfirmDialog
        open={confirm?.type === 'unpublish'}
        onClose={() => setConfirm(null)}
        tone="primary"
        title={`Unpublish “${confirm?.article.title}”?`}
        description="It's removed from the website and goes back to Drafts. Links to it stop working until you publish it again."
        confirmLabel="Unpublish"
        loading={loadings.setArticleStatus}
        onConfirm={async () => {
          const r = done(await dispatch(setArticleStatusAsyncThunk({ id: confirm.article.id, status: 'draft' })));
          if (!r.error) setConfirm(null);
        }}
      />
      <ConfirmDialog
        open={confirm?.type === 'delete'}
        onClose={() => setConfirm(null)}
        title={`Delete “${confirm?.article.title}”?`}
        description="The article and its cover image are removed permanently. Archive it instead to keep a copy."
        confirmLabel="Delete permanently"
        loading={loadings.deleteArticle}
        onConfirm={async () => {
          const r = await dispatch(deleteArticleAsyncThunk(confirm.article.id));
          if (!r.error) {
            setConfirm(null);
            onDeleted?.(confirm.article);
          }
        }}
      />
    </>
  );

  return { menu, dialogs, openPublish: setPublishing, confirmUnpublish: (a) => setConfirm({ type: 'unpublish', article: a }), confirmDelete: (a) => setConfirm({ type: 'delete', article: a }), can };
}
