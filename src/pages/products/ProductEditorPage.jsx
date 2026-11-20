import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Archive, ArrowLeft, CircleDollarSign, Eye, Globe, History, ImagePlus, ListChecks, Lock, Package, Ruler, Save, Search, Text, Trash2, Undo2 } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, Field, Input, PageHeader, Select, Skeleton, Textarea } from '@/components/ui';
import { OptionBadge, RecordTimeline, brandDot } from '@/components/records';
import {
  createProductAsyncThunk,
  deleteProductAsyncThunk,
  getBrandsAsyncThunk,
  getProductActivityAsyncThunk,
  getProductAsyncThunk,
  setProductStatusAsyncThunk,
  updateProductAsyncThunk,
} from '@/redux/pagesSlices/productSlice';
import { usePermission } from '@/hooks/usePermission';
import { useOptions } from '@/hooks/useOptions';
import { useHotkey } from '@/hooks/useHotkey';
import { formatDateTime } from '@/utils/format';
import ProductGallery from './components/ProductGallery';
import { FeatureList, SpecsEditor } from './components/ProductLists';
import { EMPTY, fromProduct, priceLabel, slugify, toBody, typesForBrand, validate } from './productUtils';

export default function ProductEditorPage() {
  const { productId } = useParams();
  const [params] = useSearchParams();
  const isNew = !productId;
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { current, brands, activity, loadings, errors: apiErrors } = useSelector((s) => s.products);
  const product = isNew ? null : current?.id === productId ? current : null;
  const types = useOptions('productTypes');
  const currencies = useOptions('currencies');
  const specLabels = useOptions('productSpecLabels');
  const canEdit = usePermission(isNew ? 'products:create' : 'products:update');
  const canPublish = usePermission('products:publish');
  const canDelete = usePermission('products:delete');

  const [form, setForm] = useState(() => ({ ...EMPTY }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    dispatch(getBrandsAsyncThunk());
    if (!isNew) {
      dispatch(getProductAsyncThunk(productId));
      dispatch(getProductActivityAsyncThunk(productId));
    }
  }, [dispatch, isNew, productId]);

  // (re)load the form when a different product arrives
  useEffect(() => {
    setForm(fromProduct(product));
    setErrors({});
  }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Add product" from a brand's tab starts in that brand
  useEffect(() => {
    if (!isNew || form.brandId || !brands.length) return;
    const wanted = brands.find((b) => b.slug === params.get('brand'));
    if (wanted) setForm((f) => ({ ...f, brandId: wanted.id, productType: typesForBrand(types, wanted.slug).length === 1 ? typesForBrand(types, wanted.slug)[0].value : '' }));
  }, [isNew, brands, types]); // eslint-disable-line react-hooks/exhaustive-deps

  const brand = brands.find((b) => b.id === form.brandId) || null;
  const typeOptions = typesForBrand(types, brand?.slug);
  const body = useMemo(() => toBody(form, product), [form, product]);
  const dirty = isNew ? !!(form.name.trim() || form.sku.trim() || form.images.length) : Object.keys(body).length > 0;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  // warn before closing the tab with unsaved work
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  /** Saves pending changes; returns the saved product, or null when invalid / failed. */
  const save = async ({ silent = false } = {}) => {
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length) {
      document.querySelector('[aria-invalid="true"]')?.focus();
      return null;
    }
    setBusy(true);
    try {
      let saved = product;
      if (isNew || Object.keys(body).length) {
        const r = await dispatch(isNew ? createProductAsyncThunk(body) : updateProductAsyncThunk({ id: product.id, silent, ...body }));
        if (r.error) return null;
        saved = r.payload;
      }
      setForm(fromProduct(saved));
      if (isNew) navigate(`/products/${saved.id}`, { replace: true });
      else dispatch(getProductActivityAsyncThunk(saved.id));
      return saved;
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (status) => {
    if (status === 'published' && !form.images.length) {
      setErrors((e) => ({ ...e, images: 'Add at least one image before publishing' }));
      return;
    }
    const saved = dirty ? await save({ silent: true }) : product;
    if (!saved) return;
    setBusy(true);
    const r = await dispatch(setProductStatusAsyncThunk({ id: saved.id, status }));
    setBusy(false);
    if (!r.error) {
      setConfirm(null);
      dispatch(getProductActivityAsyncThunk(saved.id));
    }
  };

  useHotkey('mod+s', () => canEdit && save(), { allowInInputs: true });

  if (!isNew && !product) {
    return apiErrors.getProduct && !loadings.getProduct ? (
      <EmptyState icon={Search} title="Product not found" description="It may have been deleted." action={<Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/products')}>Back to products</Button>} />
    ) : (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton className="h-[640px] rounded-2xl" />
        <Skeleton className="h-[640px] rounded-2xl" />
      </div>
    );
  }

  const status = product?.status || 'draft';
  const live = status === 'published';
  const readOnly = !canEdit;
  const currencyOptions = (currencies.length ? currencies : ['USD']).map((c) => ({ value: c, label: c }));
  const webPath = `/products/${form.slug || slugify(form.name) || '…'}`;

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Workspace' }, { label: 'Products', to: '/products' }, { label: isNew ? 'New product' : product.name }]}
        title={
          isNew ? (
            'New product'
          ) : (
            <span className="flex flex-wrap items-center gap-2">
              {product.name} <OptionBadge list="productStatuses" value={status} />
            </span>
          )
        }
        description={
          product
            ? `${product.sku} · last saved ${formatDateTime(product.updatedAt)}${product.updatedBy ? ` by ${product.updatedBy.firstName}` : ''}${dirty ? ' · unsaved changes' : ''}`
            : 'New products start as drafts. Nothing appears on the website until you publish.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate(brand ? `/products?brand=${brand.slug}` : '/products')}>
              {isNew ? 'Cancel' : 'All products'}
            </Button>
            {product && canPublish && status !== 'archived' && (
              <Button variant="secondary" icon={Archive} loading={busy} onClick={() => setConfirm('archive')}>
                Archive
              </Button>
            )}
            {product && canPublish && status === 'archived' && (
              <Button variant="secondary" icon={Undo2} loading={busy} onClick={() => changeStatus('draft')}>
                Restore to drafts
              </Button>
            )}
            {canEdit && (
              <Button variant={live || !canPublish ? 'accent' : 'secondary'} icon={Save} loading={busy} disabled={!isNew && !dirty} onClick={() => save()}>
                {isNew || !live ? 'Save draft' : 'Save changes'}
              </Button>
            )}
            {canPublish && canEdit && !live && (
              <Button variant="accent" icon={Globe} loading={busy} onClick={() => changeStatus('published')}>
                {isNew ? 'Save & publish' : 'Publish'}
              </Button>
            )}
          </div>
        }
      />

      {readOnly && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-mist-100 px-4 py-2.5 text-[13px] text-navy-700 ring-1 ring-line">
          <Eye className="size-4" /> You can view this product but not edit it.
        </p>
      )}

      <form
        className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]"
        onSubmit={(e) => {
          e.preventDefault();
          if (canEdit) save();
        }}
      >
        <fieldset disabled={readOnly} className="min-w-0 space-y-6">
          <Card className="animate-slide-up">
            <CardHeader icon={Package} title="Product" description="Brand, type, name and SKU" />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <Field label="Brand" required error={errors.brandId}>
                <Select
                  value={form.brandId}
                  onChange={(v) => {
                    const slug = brands.find((b) => b.id === v)?.slug;
                    const allowed = typesForBrand(types, slug);
                    set({ brandId: v, productType: allowed.some((t) => t.value === form.productType) ? form.productType : allowed.length === 1 ? allowed[0].value : '' });
                  }}
                  options={brands.map((b) => ({ value: b.id, label: b.name, dot: brandDot(b.slug) }))}
                  placeholder="Choose a brand"
                  error={errors.brandId}
                  aria-label="Brand"
                  disabled={readOnly}
                />
              </Field>
              <Field label="Product type" required error={errors.productType}>
                <Select value={form.productType} onChange={(v) => set({ productType: v })} options={typeOptions} placeholder={brand ? 'Choose a type' : 'Choose the brand first'} error={errors.productType} aria-label="Product type" disabled={readOnly || !brand} />
              </Field>
              <Field label="Product name" required error={errors.name} className="sm:col-span-2">
                <Input value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={200} placeholder="e.g. AirGuard XP" error={errors.name} autoFocus={isNew} />
              </Field>
              <Field label="SKU / code" required error={errors.sku} hint="Unique across the catalog. Website orders are matched to products by SKU.">
                <Input value={form.sku} onChange={(e) => set({ sku: e.target.value })} maxLength={40} placeholder="e.g. XP, T19, ACC-01" error={errors.sku} className="font-mono" />
              </Field>
              <Field label="Current role" optional hint="Its place in the range">
                <Input value={form.role} onChange={(e) => set({ role: e.target.value })} maxLength={120} placeholder="e.g. Flagship model" />
              </Field>
              <Field label="Web address" optional error={errors.slug} hint={live ? `${webPath} · changing it breaks existing links` : webPath} className="sm:col-span-2">
                <Input value={form.slug} onChange={(e) => set({ slug: e.target.value.toLowerCase() })} placeholder={slugify(form.name) || 'generated from the name'} className="font-mono text-[13px]" />
              </Field>
            </CardBody>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader icon={ImagePlus} title="Images" description="Add as many photos as you need. The first one is the main image on the website and in the CRM." />
            <CardBody>
              <ProductGallery value={form.images} onChange={(images) => { set({ images }); if (images.length) setErrors((e) => ({ ...e, images: undefined })); }} disabled={readOnly} productName={form.name} />
              {errors.images && <p className="mt-2 text-xs font-medium text-danger-700">{errors.images}</p>}
            </CardBody>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader icon={Text} title="Website content" description="Use only wording from the approved Phase 1 documents" />
            <CardBody className="space-y-4">
              <Field label="Summary" optional hint="The opening sentence on the product page and cards">
                <Textarea rows={2} value={form.summary} onChange={(e) => set({ summary: e.target.value })} maxLength={2000} />
              </Field>
              <Field label="Description" optional>
                <Textarea rows={5} value={form.description} onChange={(e) => set({ description: e.target.value })} maxLength={20000} />
              </Field>
              <Field label="Best for" optional hint="Who the product suits (best-fit routing)">
                <Input value={form.bestFor} onChange={(e) => set({ bestFor: e.target.value })} maxLength={1000} placeholder="e.g. Practice already owning extra-oral suction" />
              </Field>
            </CardBody>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader icon={ListChecks} title="Key features" description="One per line, in the order they should appear" />
            <CardBody>
              <FeatureList value={form.features} onChange={(features) => set({ features })} disabled={readOnly} />
            </CardBody>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader icon={Ruler} title="Specifications" description="Label and value, e.g. Dimensions → 26.66 × 15.87 × 7 in" />
            <CardBody>
              <SpecsEditor value={form.specs} onChange={(specs) => { set({ specs }); setErrors((e) => ({ ...e, specs: undefined })); }} disabled={readOnly} suggestions={(brand && specLabels?.[brand.slug]) || []} />
              {errors.specs && <p className="mt-2 text-xs font-medium text-danger-700">{errors.specs}</p>}
            </CardBody>
          </Card>
        </fieldset>

        {/* ---- side ---- */}
        <div className="space-y-5 lg:sticky lg:top-20">
          <Card className="animate-slide-up">
            <CardHeader icon={CircleDollarSign} title="Price" />
            <CardBody className="space-y-3">
              <fieldset disabled={readOnly} className="grid grid-cols-[minmax(0,1fr)_100px] gap-3">
                <Field label="Price" optional error={errors.price}>
                  <Input inputMode="decimal" value={form.price} onChange={(e) => set({ price: e.target.value })} placeholder="e.g. 26.95" error={errors.price} className="tabular" />
                </Field>
                <Field label="Currency">
                  <Select value={form.currency} onChange={(v) => set({ currency: v })} options={currencyOptions} aria-label="Currency" disabled={readOnly} />
                </Field>
              </fieldset>
              <p className="text-xs text-muted">
                Shown as <span className="font-medium text-navy-800">{priceLabel(form)}</span>. Leave empty when the price isn't published.
              </p>
            </CardBody>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader icon={Lock} title="Internal" description="For staff only, never shown on the website" />
            <CardBody>
              <fieldset disabled={readOnly} className="space-y-4">
                <Field label="Commercial positioning" optional>
                  <Textarea rows={3} value={form.positioning} onChange={(e) => set({ positioning: e.target.value })} maxLength={2000} />
                </Field>
                <Field label="Primary source" optional error={errors.sourceUrl} hint="Where the product facts come from">
                  <Input type="url" value={form.sourceUrl} onChange={(e) => set({ sourceUrl: e.target.value })} placeholder="https://" error={errors.sourceUrl} />
                </Field>
                <Field label="Notes" optional hint="Open questions, claims to avoid, supplier details">
                  <Textarea rows={4} value={form.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={5000} />
                </Field>
              </fieldset>
            </CardBody>
          </Card>

          {product && (
            <Card className="animate-slide-up">
              <CardHeader icon={History} title="History" />
              <CardBody>
                <RecordTimeline items={activity} loading={loadings.getProductActivity && !activity.length} />
              </CardBody>
            </Card>
          )}

          {product && canDelete && status !== 'published' && (
            <Button variant="danger-ghost" icon={Trash2} onClick={() => setConfirm('delete')} className="w-full">
              Delete product
            </Button>
          )}
        </div>
        <button type="submit" hidden />
      </form>

      <ConfirmDialog
        open={confirm === 'archive'}
        onClose={() => setConfirm(null)}
        tone="primary"
        title={`Archive “${product?.name}”?`}
        description={`${live ? 'It disappears from the website. ' : ''}Archived products are kept for the record and can be restored to drafts any time.${dirty ? ' Your unsaved changes are saved first.' : ''}`}
        confirmLabel="Archive"
        loading={busy}
        onConfirm={() => changeStatus('archived')}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        title={`Delete “${product?.name}”?`}
        description="The product and all its images are removed permanently. Products that appear on orders can only be archived."
        confirmLabel="Delete permanently"
        loading={loadings.deleteProduct}
        onConfirm={async () => {
          const r = await dispatch(deleteProductAsyncThunk(product.id));
          if (!r.error) navigate(brand ? `/products?brand=${brand.slug}` : '/products', { replace: true });
        }}
      />
    </div>
  );
}
