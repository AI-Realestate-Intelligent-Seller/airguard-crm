import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Eye, Globe, History, Pencil, Save } from 'lucide-react';
import { Button, Drawer, Field, Input, Select, Switch, Tabs, Textarea } from '@/components/ui';
import { OptionBadge, RecordTimeline } from '@/components/records';
import { createBookAsyncThunk, getBookActivityAsyncThunk, setBookStatusAsyncThunk, updateBookAsyncThunk } from '@/redux/pagesSlices/bookSlice';
import { usePermission } from '@/hooks/usePermission';
import { useOptions } from '@/hooks/useOptions';
import { mediaUrl } from '@/service/constants';
import { formatDateTime, formatMoney } from '@/utils/format';
import BookCover from './BookCover';
import CoverUploader from './CoverUploader';

const EMPTY = {
  title: '',
  shortTitle: '',
  subtitle: '',
  author: '',
  description: '',
  language: '',
  isbn: '',
  pages: '',
  price: '',
  currency: 'USD',
  buyUrl: '',
  coverId: null,
  coverUrl: null,
  spineColor: '#253149',
  featured: false,
  slug: '',
};

const fromBook = (b) =>
  b
    ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, b[k] === null || b[k] === undefined ? EMPTY[k] : k === 'pages' || k === 'price' ? String(b[k]) : b[k]]))
    : EMPTY;

const slugify = (t) =>
  t
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

/** API body: only fields that changed (all of them when creating). */
const toBody = (form, original) => {
  const out = {};
  Object.keys(EMPTY).forEach((k) => {
    if (k === 'coverUrl') return;
    let v = form[k];
    if (k === 'pages') v = v === '' ? null : Number(v);
    if (k === 'price') v = v === '' ? null : Number(v);
    if (!original || String(v ?? '') !== String(fromBook(original)[k] ?? '')) out[k] = v;
  });
  if (!original && !out.slug) delete out.slug;
  return out;
};

const validate = (f) => {
  const e = {};
  if (!f.title.trim()) e.title = 'Title is required';
  if (!f.author.trim()) e.author = 'Author is required';
  if (f.price !== '' && (Number.isNaN(Number(f.price)) || Number(f.price) < 0)) e.price = 'Enter a valid price';
  if (f.pages !== '' && (!Number.isInteger(Number(f.pages)) || Number(f.pages) < 1)) e.pages = 'Whole number';
  if (f.buyUrl && !/^https?:\/\/\S+$/i.test(f.buyUrl)) e.buyUrl = 'Must start with https://';
  if (f.isbn && !/^[0-9Xx-]{10,17}$/.test(f.isbn)) e.isbn = '10 or 13 digits';
  if (f.slug && !/^[a-z0-9-]+$/.test(f.slug)) e.slug = 'Lowercase letters, numbers and dashes';
  return e;
};

/** What the website card will look like. */
function WebsitePreview({ form }) {
  return (
    <div className="rounded-2xl bg-navy-950 p-5 text-white">
      <p className="mb-4 flex items-center gap-1.5 text-[10.5px] font-semibold tracking-[0.14em] text-aqua-300 uppercase">
        <Globe className="size-3" /> Website preview
      </p>
      <div className="mx-auto w-36">
        <BookCover book={form} src={mediaUrl(form.coverUrl)} />
      </div>
      <div className="mt-4 text-center">
        <p className="font-display text-[15px] leading-snug font-semibold">{form.title || 'Book title'}</p>
        {form.subtitle && <p className="mt-0.5 text-xs text-navy-200">{form.subtitle}</p>}
        <p className="mt-2 text-xs text-mist-300">{form.author || 'Author'}</p>
        {form.price !== '' && !Number.isNaN(Number(form.price)) && <p className="mt-2 text-sm font-semibold text-white">{formatMoney(Number(form.price), form.currency)}</p>}
      </div>
      <p className="mt-4 truncate text-center text-[11px] text-navy-300">/book-store/{form.slug || slugify(form.title) || 'web-address'}</p>
    </div>
  );
}

export default function BookEditorDrawer({ open, book, onClose, onSaved }) {
  const dispatch = useDispatch();
  const { loadings, activity } = useSelector((s) => s.books);
  const currencies = useOptions('currencies');
  const canEdit = usePermission(book ? 'books:update' : 'books:create');
  const canPublish = usePermission('books:publish');
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [tab, setTab] = useState('edit');

  useEffect(() => {
    if (!open) return;
    setForm(fromBook(book));
    setErrors({});
    setTab('edit');
    if (book) dispatch(getBookActivityAsyncThunk(book.id));
  }, [open, book?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const body = useMemo(() => toBody(form, book), [form, book]);
  const dirty = Object.keys(body).length > 0;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const save = async ({ publish = false } = {}) => {
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length) {
      setTab('edit');
      return;
    }
    let saved = book;
    if (!book || dirty) {
      const r = await dispatch(book ? updateBookAsyncThunk({ id: book.id, ...body }) : createBookAsyncThunk(body));
      if (r.error) return;
      saved = r.payload;
    }
    if (publish) {
      const r = await dispatch(setBookStatusAsyncThunk({ id: saved.id, status: 'published' }));
      if (r.error) {
        onSaved?.(saved);
        return;
      }
      saved = r.payload;
    }
    onSaved?.(saved);
    onClose();
  };

  const saving = loadings.createBook || loadings.updateBook || loadings.setBookStatus;
  const currencyOptions = (currencies.length ? currencies : ['USD']).map((c) => ({ value: c, label: c }));

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-4xl"
      title={
        book ? (
          <span className="flex flex-wrap items-center gap-2">
            {book.title} <OptionBadge list="bookStatuses" value={book.status} />
          </span>
        ) : (
          'Add a book'
        )
      }
      description={book ? `Last edited ${formatDateTime(book.updatedAt)}${book.updatedBy ? ` by ${book.updatedBy.firstName}` : ''}` : 'New books start as drafts. Publish them when they are ready for the website.'}
      footer={
        canEdit && (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            {(!book || book.status !== 'published') && canPublish && (
              <Button variant="secondary" icon={Globe} loading={saving} onClick={() => save({ publish: true })} disabled={!form.coverId} title={!form.coverId ? 'Add a cover image first' : undefined}>
                {book ? 'Save & publish' : 'Save & publish'}
              </Button>
            )}
            <Button variant="accent" icon={Save} loading={saving} onClick={() => save()} disabled={book && !dirty}>
              {book ? 'Save changes' : 'Save draft'}
            </Button>
          </>
        )
      }
    >
      {book && (
        <Tabs
          className="-mt-2 mb-5"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'edit', label: 'Details', icon: Pencil },
            { value: 'history', label: 'History', icon: History },
          ]}
        />
      )}
      {tab === 'history' && book ? (
        <RecordTimeline items={activity} loading={loadings.getBookActivity && !activity.length} />
      ) : (
        <form
          className="grid gap-6 md:grid-cols-[minmax(0,1fr)_240px]"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <fieldset disabled={!canEdit} className="min-w-0 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title" required error={errors.title} className="sm:col-span-2">
                <Input value={form.title} onChange={(e) => set({ title: e.target.value })} data-autofocus />
              </Field>
              <Field label="Subtitle" optional className="sm:col-span-2">
                <Input value={form.subtitle} onChange={(e) => set({ subtitle: e.target.value })} />
              </Field>
              <Field label="Author" required error={errors.author}>
                <Input value={form.author} onChange={(e) => set({ author: e.target.value })} placeholder="Dr. James Orrington" />
              </Field>
              <Field label="Short title" optional hint="Used where space is tight, like menus">
                <Input value={form.shortTitle} onChange={(e) => set({ shortTitle: e.target.value })} />
              </Field>
            </div>

            <Field label="Description" optional hint="Shown on the book's page on the website">
              <Textarea rows={5} value={form.description} onChange={(e) => set({ description: e.target.value })} />
            </Field>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Price" optional error={errors.price}>
                <Input inputMode="decimal" value={form.price} onChange={(e) => set({ price: e.target.value })} placeholder="19.99" />
              </Field>
              <Field label="Currency">
                <Select value={form.currency} onChange={(v) => set({ currency: v })} options={currencyOptions} />
              </Field>
              <Field label="Pages" optional error={errors.pages}>
                <Input inputMode="numeric" value={form.pages} onChange={(e) => set({ pages: e.target.value })} />
              </Field>
              <Field label="Language" optional>
                <Input value={form.language} onChange={(e) => set({ language: e.target.value })} placeholder="English" />
              </Field>
              <Field label="ISBN" optional error={errors.isbn} className="sm:col-span-2">
                <Input value={form.isbn} onChange={(e) => set({ isbn: e.target.value })} placeholder="978-…" />
              </Field>
            </div>

            <Field label="Where to buy" optional error={errors.buyUrl} hint="Link for the website's “Buy” button (e.g. Amazon)">
              <Input type="url" value={form.buyUrl} onChange={(e) => set({ buyUrl: e.target.value })} placeholder="https://" />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Web address" optional error={errors.slug} hint={`/book-store/${form.slug || slugify(form.title) || '…'}`}>
                <Input value={form.slug} onChange={(e) => set({ slug: e.target.value.toLowerCase() })} placeholder={slugify(form.title) || 'generated from the title'} />
              </Field>
              <Field label="Spine color" hint="Edge color on the website's 3D shelf">
                <div className="flex items-center gap-2">
                  <input type="color" value={form.spineColor || '#253149'} onChange={(e) => set({ spineColor: e.target.value })} className="h-10 w-12 cursor-pointer rounded-lg border border-line-strong bg-white p-1" aria-label="Pick spine color" />
                  <Input value={form.spineColor} onChange={(e) => set({ spineColor: e.target.value })} className="font-mono" />
                </div>
              </Field>
            </div>

            <Switch checked={form.featured} onChange={(v) => set({ featured: v })} label="Feature this book" description="Highlighted first on the website's bookstore." />
          </fieldset>

          <aside className="space-y-4">
            <WebsitePreview form={form} />
            {canEdit && (
              <CoverUploader
                hasCover={!!form.coverId}
                onUploaded={(media) => set({ coverId: media.id, coverUrl: media.url })}
                onRemove={() => set({ coverId: null, coverUrl: null })}
              />
            )}
            {book?.status === 'published' && (
              <p className="flex items-start gap-1.5 text-xs text-muted">
                <Eye className="mt-0.5 size-3.5 shrink-0" /> Live on the website. Saved changes appear there within a minute.
              </p>
            )}
          </aside>
          <button type="submit" hidden />
        </form>
      )}
    </Drawer>
  );
}
