import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Archive, BookPlus, Globe, GripVertical, Library, MoreHorizontal, Pencil, SearchX, Star, Trash2, Undo2 } from 'lucide-react';
import { Badge, Button, Card, ConfirmDialog, Dropdown, DropdownItem, DropdownSeparator, EmptyState, IconButton, PageHeader, SearchInput, SegmentedControl, Skeleton, Tooltip } from '@/components/ui';
import { OptionBadge } from '@/components/records';
import { deleteBookAsyncThunk, getBooksAsyncThunk, moveBook, reorderBooksAsyncThunk, setBookStatusAsyncThunk } from '@/redux/pagesSlices/bookSlice';
import { usePermission } from '@/hooks/usePermission';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatMoney, relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import BookCover from './components/BookCover';
import BookEditorDrawer from './components/BookEditorDrawer';

const DEFAULTS = { status: '', q: '', book: '', new: '' };

function BookCard({ book, index, draggable, onOpen, menu, dragHandlers, dragging, dropTarget }) {
  return (
    <li
      draggable={draggable}
      {...(draggable ? dragHandlers(index) : {})}
      className={cn(
        'group relative flex flex-col rounded-2xl border bg-surface p-4 shadow-card transition-all duration-200',
        dragging ? 'scale-[0.98] opacity-40' : 'hover:-translate-y-0.5 hover:shadow-pop',
        dropTarget ? 'border-brand-400 ring-2 ring-brand-200' : 'border-line'
      )}
    >
      <div className="absolute top-3 right-3 z-[1] flex items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
        {menu.length > 0 && (
          <Dropdown label={`Actions for ${book.title}`} trigger={<IconButton icon={MoreHorizontal} label={`Actions for ${book.title}`} size="sm" variant="secondary" />}>
            {menu}
          </Dropdown>
        )}
      </div>
      {draggable && (
        <span className="absolute top-3 left-3 z-[1] cursor-grab text-subtle opacity-0 transition-opacity group-hover:opacity-100 active:cursor-grabbing" aria-hidden>
          <GripVertical className="size-4" />
        </span>
      )}
      <button type="button" onClick={() => onOpen(book)} className="flex flex-1 cursor-pointer flex-col text-left focus-visible:outline-none">
        <div className="mx-auto w-[62%] py-2 transition-transform duration-300 group-hover:-rotate-1 group-hover:scale-[1.02]">
          <BookCover book={book} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <OptionBadge list="bookStatuses" value={book.status} size="sm" />
          {book.featured && (
            <Badge size="sm" tone="accent">
              <Star className="size-3 fill-current" /> Featured
            </Badge>
          )}
        </div>
        <p className="mt-2 line-clamp-2 font-display text-[15px] leading-snug font-semibold text-ink">{book.title}</p>
        {book.subtitle && <p className="mt-0.5 line-clamp-1 text-[12.5px] text-muted">{book.subtitle}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3 text-xs">
          <span className="truncate text-navy-600">{book.author}</span>
          <span className="shrink-0 font-semibold text-ink tabular">{book.price !== null ? formatMoney(book.price, book.currency) : ''}</span>
        </div>
        <p className="mt-1 text-[11px] text-subtle">Edited {relativeTime(book.updatedAt)}</p>
      </button>
    </li>
  );
}

export default function BooksPage() {
  const dispatch = useDispatch();
  const { list, stats, loaded, loadings } = useSelector((s) => s.books);
  const canCreate = usePermission('books:create');
  const canUpdate = usePermission('books:update');
  const canPublish = usePermission('books:publish');
  const canDelete = usePermission('books:delete');

  const [filters, setFilters] = useUrlFilters(DEFAULTS);
  const [search, setSearch] = useState(filters.q);
  const debounced = useDebouncedValue(search, 250);
  const [confirm, setConfirm] = useState(null);
  const [drag, setDrag] = useState({ from: null, over: null });
  const orderBefore = useRef(null);

  useEffect(() => {
    dispatch(getBooksAsyncThunk({ limit: 100 }));
  }, [dispatch]);

  useEffect(() => {
    if (debounced !== filters.q) setFilters({ q: debounced });
  }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  // filter client-side: the whole catalogue is loaded (one shelf, at most a few dozen books)
  const shown = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    return list.filter((b) => (!filters.status || b.status === filters.status) && (!q || `${b.title} ${b.subtitle || ''} ${b.author} ${b.isbn || ''}`.toLowerCase().includes(q)));
  }, [list, filters.status, filters.q]);

  const counts = useMemo(() => list.reduce((acc, b) => ({ ...acc, [b.status]: (acc[b.status] || 0) + 1 }), {}), [list]);
  const canReorder = canUpdate && !filters.status && !filters.q && list.length > 1;

  const editing = filters.new ? null : list.find((b) => b.id === filters.book) || null;
  const drawerOpen = !!filters.new || !!editing;
  const openBook = (b) => setFilters({ book: b.id, new: '' });
  const closeDrawer = () => setFilters({ book: '', new: '' });

  const dragHandlers = (index) => ({
    onDragStart: (e) => {
      orderBefore.current = list.map((b) => b.id);
      e.dataTransfer.effectAllowed = 'move';
      setDrag({ from: index, over: index });
    },
    onDragOver: (e) => {
      e.preventDefault();
      if (drag.from === null || drag.over === index) return;
      dispatch(moveBook({ from: drag.over, to: index }));
      setDrag((d) => ({ ...d, over: index }));
    },
    onDragEnd: () => {
      setDrag({ from: null, over: null });
      const ids = list.map((b) => b.id);
      if (orderBefore.current && ids.join() !== orderBefore.current.join()) dispatch(reorderBooksAsyncThunk(ids));
      orderBefore.current = null;
    },
  });

  const setStatus = (b, status) => dispatch(setBookStatusAsyncThunk({ id: b.id, status }));
  const menu = (b) => {
    const items = [];
    if (canUpdate) items.push(<DropdownItem key="edit" icon={Pencil} onSelect={() => openBook(b)}>Edit</DropdownItem>);
    if (canPublish && b.status !== 'published') items.push(<DropdownItem key="pub" icon={Globe} onSelect={() => setStatus(b, 'published')} disabled={!b.coverId} description={!b.coverId ? 'Add a cover first' : undefined}>Publish to website</DropdownItem>);
    if (canPublish && b.status === 'published') items.push(<DropdownItem key="unpub" icon={Undo2} onSelect={() => setConfirm({ type: 'unpublish', book: b })}>Unpublish</DropdownItem>);
    if (canPublish && b.status !== 'archived') items.push(<DropdownItem key="arch" icon={Archive} onSelect={() => setStatus(b, 'archived')}>Archive</DropdownItem>);
    if (canDelete && b.status !== 'published') items.push(<DropdownSeparator key="sep" />, <DropdownItem key="del" icon={Trash2} danger onSelect={() => setConfirm({ type: 'delete', book: b })}>Delete</DropdownItem>);
    return items;
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Marketing' }, { label: 'Bookstore' }]}
        title="Bookstore"
        description="Orrington Publishing titles. Published books are listed on the website's bookstore in the order shown here."
        actions={
          canCreate && (
            <Button variant="accent" icon={BookPlus} onClick={() => setFilters({ new: '1', book: '' })}>
              Add book
            </Button>
          )
        }
      />

      <Card className="mb-5 animate-slide-up">
        <div className="flex flex-col gap-3 px-5 py-3 lg:flex-row lg:items-center">
          <SegmentedControl
            size="sm"
            aria-label="Status"
            value={filters.status}
            onChange={(v) => setFilters({ status: v })}
            items={[
              { value: '', label: 'All', count: stats?.total ?? list.length },
              { value: 'published', label: 'On the website', count: counts.published || 0 },
              { value: 'draft', label: 'Drafts', count: counts.draft || 0 },
              { value: 'archived', label: 'Archived', count: counts.archived || 0 },
            ]}
          />
          <div className="min-w-0 flex-1 lg:ml-auto lg:max-w-xs">
            <SearchInput value={search} onChange={setSearch} placeholder="Search title, author or ISBN…" aria-label="Search books" />
          </div>
        </div>
        {canReorder && (
          <p className="flex items-center gap-1.5 border-t border-line px-5 py-2 text-xs text-muted">
            <GripVertical className="size-3.5" /> Drag books to change the order they appear on the website.
            {loadings.reorderBooks && <span className="text-navy-600">Saving order…</span>}
          </p>
        )}
      </Card>

      {!loaded ? (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-80 rounded-2xl" />
          ))}
        </ul>
      ) : !shown.length ? (
        <Card>
          {list.length ? (
            <EmptyState icon={SearchX} title="No books match" compact action={<Button variant="secondary" onClick={() => { setSearch(''); setFilters({ q: '', status: '' }); }}>Clear filters</Button>} />
          ) : (
            <EmptyState icon={Library} title="The shelf is empty" description="Add a book, upload its cover and publish it to list it on the website." action={canCreate && <Button variant="accent" icon={BookPlus} onClick={() => setFilters({ new: '1' })}>Add the first book</Button>} />
          )}
        </Card>
      ) : (
        <ul className="grid animate-slide-up grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {shown.map((b, i) => (
            <BookCard
              key={b.id}
              book={b}
              index={i}
              draggable={canReorder}
              dragHandlers={dragHandlers}
              dragging={drag.over === i && drag.from !== null}
              dropTarget={false}
              onOpen={openBook}
              menu={menu(b)}
            />
          ))}
          {canCreate && !filters.status && !filters.q && (
            <li>
              <Tooltip content="Add a book">
                <button
                  type="button"
                  onClick={() => setFilters({ new: '1' })}
                  className="flex h-full min-h-72 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong text-navy-500 transition-colors hover:border-brand-400 hover:bg-brand-50/40 hover:text-brand-700"
                >
                  <BookPlus className="size-7" />
                  <span className="text-[13px] font-medium">Add book</span>
                </button>
              </Tooltip>
            </li>
          )}
        </ul>
      )}

      <BookEditorDrawer
        open={drawerOpen}
        book={editing}
        onClose={closeDrawer}
        onSaved={() => dispatch(getBooksAsyncThunk({ limit: 100 }))}
      />

      <ConfirmDialog
        open={confirm?.type === 'unpublish'}
        onClose={() => setConfirm(null)}
        tone="primary"
        title={`Unpublish “${confirm?.book.title}”?`}
        description="It disappears from the website's bookstore and goes back to Drafts. You can publish it again any time."
        confirmLabel="Unpublish"
        loading={loadings.setBookStatus}
        onConfirm={async () => {
          const r = await dispatch(setBookStatusAsyncThunk({ id: confirm.book.id, status: 'draft' }));
          if (!r.error) setConfirm(null);
        }}
      />
      <ConfirmDialog
        open={confirm?.type === 'delete'}
        onClose={() => setConfirm(null)}
        title={`Delete “${confirm?.book.title}”?`}
        description="The book and its cover image are removed permanently. Archive it instead to keep a record."
        confirmLabel="Delete permanently"
        loading={loadings.deleteBook}
        onConfirm={async () => {
          const r = await dispatch(deleteBookAsyncThunk(confirm.book.id));
          if (!r.error) setConfirm(null);
        }}
      />
    </div>
  );
}
