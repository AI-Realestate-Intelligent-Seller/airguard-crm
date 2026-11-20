import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Archive, Boxes, Globe, GripVertical, ImageOff, Images, MoreHorizontal, PackagePlus, Pencil, SearchX, Star, Tags, Trash2, Undo2 } from 'lucide-react';
import { Badge, Button, Card, ConfirmDialog, Dropdown, DropdownItem, DropdownSeparator, EmptyState, IconButton, PageHeader, SearchInput, SegmentedControl, Select, Skeleton } from '@/components/ui';
import { OptionBadge, brandDot } from '@/components/records';
import { deleteProductAsyncThunk, getBrandsAsyncThunk, getProductsAsyncThunk, moveProduct, reorderProductsAsyncThunk, setProductStatusAsyncThunk } from '@/redux/pagesSlices/productSlice';
import { usePermission } from '@/hooks/usePermission';
import { useOptions } from '@/hooks/useOptions';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { mediaUrl } from '@/service/constants';
import { relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import BrandsDrawer from './components/BrandsDrawer';
import { priceLabel, typesForBrand } from './productUtils';

const DEFAULTS = { brand: '', status: '', type: '', q: '', brands: '' };

function ProductCard({ product, menu, onOpen, draggable, dragHandlers, dragging }) {
  const image = product.imageUrl || product.images?.[0]?.url;
  return (
    <li
      draggable={draggable}
      {...(draggable ? dragHandlers : {})}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card transition-all duration-200',
        dragging ? 'scale-[0.98] opacity-40' : 'hover:-translate-y-0.5 hover:shadow-pop'
      )}
    >
      <div className="absolute top-2.5 right-2.5 z-[1] opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
        {menu.length > 0 && (
          <Dropdown label={`Actions for ${product.name}`} trigger={<IconButton icon={MoreHorizontal} label={`Actions for ${product.name}`} size="sm" variant="secondary" />}>
            {menu}
          </Dropdown>
        )}
      </div>
      {draggable && (
        <span className="absolute top-2.5 left-2.5 z-[1] cursor-grab rounded-md bg-white/90 p-1 text-subtle opacity-0 shadow-sm transition-opacity group-hover:opacity-100 active:cursor-grabbing" aria-hidden>
          <GripVertical className="size-4" />
        </span>
      )}
      <button type="button" onClick={() => onOpen(product)} className="flex flex-1 cursor-pointer flex-col text-left focus-visible:outline-none">
        <div className="relative flex aspect-[4/3] items-center justify-center bg-mist-100">
          {image ? (
            <img src={mediaUrl(image)} alt={product.images?.[0]?.altText || product.name} className="size-full object-contain p-4 transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-xs text-subtle">
              <ImageOff className="size-6" /> No image yet
            </span>
          )}
          {product.images?.length > 1 && (
            <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-white/90 px-1.5 py-0.5 text-[11px] font-medium text-navy-700 shadow-sm">
              <Images className="size-3" /> {product.images.length}
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col p-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <OptionBadge list="productStatuses" value={product.status} size="sm" />
            {product.featured && (
              <Badge size="sm" tone="accent">
                <Star className="size-3 fill-current" /> Featured
              </Badge>
            )}
          </div>
          <p className="mt-2 line-clamp-2 font-display text-[15px] leading-snug font-semibold text-ink">{product.name}</p>
          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12.5px] text-muted">
            <span className={cn('size-1.5 shrink-0 rounded-full', brandDot(product.brand?.slug))} />
            <span className="shrink-0 font-mono text-[11.5px] text-navy-700">{product.sku}</span>
            {product.role && <span className="truncate">· {product.role}</span>}
          </p>
          <div className="mt-auto flex items-end justify-between gap-2 pt-3 text-xs">
            <span className="text-subtle">Edited {relativeTime(product.updatedAt)}</span>
            <span className={cn('shrink-0 tabular', product.price === null ? 'text-muted' : 'font-semibold text-ink')}>{priceLabel(product)}</span>
          </div>
        </div>
      </button>
    </li>
  );
}

export default function ProductsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { list, brands, loaded, loadings } = useSelector((s) => s.products);
  const types = useOptions('productTypes');
  const canCreate = usePermission('products:create');
  const canUpdate = usePermission('products:update');
  const canPublish = usePermission('products:publish');
  const canDelete = usePermission('products:delete');

  const [filters, setFilters] = useUrlFilters(DEFAULTS);
  const [search, setSearch] = useState(filters.q);
  const debounced = useDebouncedValue(search, 250);
  const [confirm, setConfirm] = useState(null);
  const [drag, setDrag] = useState(null); // index within the brand being dragged
  const orderBefore = useRef(null);

  useEffect(() => {
    dispatch(getProductsAsyncThunk());
    dispatch(getBrandsAsyncThunk());
  }, [dispatch]);

  useEffect(() => {
    if (debounced !== filters.q) setFilters({ q: debounced });
  }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps

  const brandIndex = useMemo(() => Object.fromEntries(brands.map((b, i) => [b.slug, i])), [brands]);
  const brand = brands.find((b) => b.slug === filters.brand) || null;

  // brand by brand, then the display order staff set
  const ordered = useMemo(
    () => [...list].sort((a, b) => (brandIndex[a.brand?.slug] ?? 9) - (brandIndex[b.brand?.slug] ?? 9) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [list, brandIndex]
  );
  const shown = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    return ordered.filter(
      (p) =>
        (!filters.brand || p.brand?.slug === filters.brand) &&
        (!filters.status || p.status === filters.status) &&
        (!filters.type || p.productType === filters.type) &&
        (!q || `${p.name} ${p.sku} ${p.role || ''}`.toLowerCase().includes(q))
    );
  }, [ordered, filters.brand, filters.status, filters.type, filters.q]);

  const inScope = filters.brand ? list.filter((p) => p.brand?.slug === filters.brand) : list;
  const counts = inScope.reduce((acc, p) => ({ ...acc, [p.status]: (acc[p.status] || 0) + 1 }), {});
  const canReorder = canUpdate && !!brand && !filters.status && !filters.type && !filters.q && shown.length > 1;
  const typeOptions = typesForBrand(types, filters.brand);

  const dragHandlers = (index) => ({
    onDragStart: (e) => {
      orderBefore.current = shown.map((p) => p.id);
      e.dataTransfer.effectAllowed = 'move';
      setDrag(index);
    },
    onDragOver: (e) => {
      e.preventDefault();
      if (drag === null || drag === index) return;
      dispatch(moveProduct({ brandId: brand.id, from: drag, to: index }));
      setDrag(index);
    },
    onDragEnd: () => {
      setDrag(null);
      const ids = shown.map((p) => p.id);
      if (orderBefore.current && ids.join() !== orderBefore.current.join()) dispatch(reorderProductsAsyncThunk({ brandId: brand.id, ids }));
      orderBefore.current = null;
    },
  });

  const open = (p) => navigate(`/products/${p.id}`);
  const setStatus = (p, status) => dispatch(setProductStatusAsyncThunk({ id: p.id, status }));
  const menu = (p) => {
    const items = [];
    items.push(<DropdownItem key="edit" icon={Pencil} onSelect={() => open(p)}>{canUpdate ? 'Edit' : 'View'}</DropdownItem>);
    const hasImage = p.images?.length > 0;
    if (canPublish && p.status !== 'published') items.push(<DropdownItem key="pub" icon={Globe} onSelect={() => setStatus(p, 'published')} disabled={!hasImage} description={!hasImage ? 'Add an image first' : undefined}>Publish to website</DropdownItem>);
    if (canPublish && p.status === 'published') items.push(<DropdownItem key="unpub" icon={Undo2} onSelect={() => setConfirm({ type: 'unpublish', product: p })}>Unpublish</DropdownItem>);
    if (canPublish && p.status !== 'archived') items.push(<DropdownItem key="arch" icon={Archive} onSelect={() => setStatus(p, 'archived')}>Archive</DropdownItem>);
    if (canDelete && p.status !== 'published') items.push(<DropdownSeparator key="sep" />, <DropdownItem key="del" icon={Trash2} danger onSelect={() => setConfirm({ type: 'delete', product: p })}>Delete</DropdownItem>);
    return items;
  };
  const addHref = `/products/new${filters.brand ? `?brand=${filters.brand}` : ''}`;

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Workspace' }, { label: 'Products' }]}
        title="Product catalog"
        description="AirGuard, King Hydrogen and Arcane Herb. Published products appear on the website in the order shown here."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" icon={Tags} onClick={() => setFilters({ brands: '1' })}>
              Brands
            </Button>
            {canCreate && (
              <Button variant="accent" icon={PackagePlus} onClick={() => navigate(addHref)}>
                Add product
              </Button>
            )}
          </div>
        }
      />

      {/* brand switcher */}
      <div className="mb-4 grid animate-slide-up grid-cols-2 gap-3 lg:grid-cols-4" role="tablist" aria-label="Brand">
        {[{ slug: '', name: 'All brands', counts: { total: list.length, published: list.filter((p) => p.status === 'published').length } }, ...brands].map((b) => {
          const active = filters.brand === b.slug;
          const total = b.slug ? list.filter((p) => p.brand?.slug === b.slug).length : list.length;
          const live = (b.slug ? list.filter((p) => p.brand?.slug === b.slug) : list).filter((p) => p.status === 'published').length;
          return (
            <button
              key={b.slug || 'all'}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilters({ brand: b.slug, type: '' })}
              className={cn(
                'flex cursor-pointer flex-col items-start rounded-2xl border bg-surface px-4 py-3 text-left shadow-card transition-all',
                active ? 'border-brand-400 ring-2 ring-brand-200' : 'border-line hover:border-line-strong'
              )}
            >
              <span className="flex items-center gap-2 text-[13.5px] font-semibold text-ink">
                {b.slug ? <span className={cn('size-2 rounded-full', brandDot(b.slug))} /> : <Boxes className="size-3.5 text-navy-500" />}
                {b.name}
              </span>
              <span className="mt-1 text-xs text-muted tabular">
                {loaded ? `${total} products · ${live} on the website` : '…'}
              </span>
            </button>
          );
        })}
      </div>

      <Card className="mb-5 animate-slide-up">
        <div className="flex flex-col gap-3 px-5 py-3 lg:flex-row lg:items-center">
          <SegmentedControl
            size="sm"
            aria-label="Status"
            value={filters.status}
            onChange={(v) => setFilters({ status: v })}
            items={[
              { value: '', label: 'All', count: inScope.length },
              { value: 'published', label: 'On the website', count: counts.published || 0 },
              { value: 'draft', label: 'Drafts', count: counts.draft || 0 },
              { value: 'archived', label: 'Archived', count: counts.archived || 0 },
            ]}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row lg:justify-end">
            <Select size="sm" className="sm:w-56" aria-label="Product type" value={filters.type} onChange={(v) => setFilters({ type: v })} options={[{ value: '', label: 'All types' }, ...typeOptions]} />
            <div className="min-w-0 sm:w-72">
              <SearchInput value={search} onChange={setSearch} placeholder="Search name, SKU or role…" aria-label="Search products" />
            </div>
          </div>
        </div>
        {canReorder && (
          <p className="flex items-center gap-1.5 border-t border-line px-5 py-2 text-xs text-muted">
            <GripVertical className="size-3.5" /> Drag products to change the order they appear on the website.
            {loadings.reorderProducts && <span className="text-navy-600">Saving order…</span>}
          </p>
        )}
        {canUpdate && !brand && !filters.q && list.length > 1 && (
          <p className="border-t border-line px-5 py-2 text-xs text-muted">Choose a brand above to change its display order.</p>
        )}
      </Card>

      {!loaded ? (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-72 rounded-2xl" />
          ))}
        </ul>
      ) : !shown.length ? (
        <Card>
          {list.length ? (
            <EmptyState
              icon={SearchX}
              title="No products match"
              compact
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    setFilters({ q: '', status: '', type: '' });
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Boxes}
              title="The catalog is empty"
              description="Add a product with its SKU, price and photos, then publish it to show it on the website."
              action={canCreate && <Button variant="accent" icon={PackagePlus} onClick={() => navigate(addHref)}>Add the first product</Button>}
            />
          )}
        </Card>
      ) : (
        <ul className="grid animate-slide-up grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4" aria-label="Products">
          {shown.map((p, i) => (
            <ProductCard key={p.id} product={p} menu={menu(p)} onOpen={open} draggable={canReorder} dragHandlers={dragHandlers(i)} dragging={drag === i} />
          ))}
        </ul>
      )}

      <BrandsDrawer open={!!filters.brands} onClose={() => setFilters({ brands: '' })} canEdit={canUpdate} />

      <ConfirmDialog
        open={confirm?.type === 'unpublish'}
        onClose={() => setConfirm(null)}
        tone="primary"
        title={`Unpublish “${confirm?.product.name}”?`}
        description="It disappears from the website and goes back to Drafts. You can publish it again any time."
        confirmLabel="Unpublish"
        loading={loadings.setProductStatus}
        onConfirm={async () => {
          const r = await dispatch(setProductStatusAsyncThunk({ id: confirm.product.id, status: 'draft' }));
          if (!r.error) setConfirm(null);
        }}
      />
      <ConfirmDialog
        open={confirm?.type === 'delete'}
        onClose={() => setConfirm(null)}
        title={`Delete “${confirm?.product.name}”?`}
        description="The product and all its images are removed permanently. Archive it instead to keep a record. Products that appear on orders can only be archived."
        confirmLabel="Delete permanently"
        loading={loadings.deleteProduct}
        onConfirm={async () => {
          const r = await dispatch(deleteProductAsyncThunk(confirm.product.id));
          if (!r.error) setConfirm(null);
        }}
      />
    </div>
  );
}
