import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ExternalLink, Save } from 'lucide-react';
import { Button, Drawer, Field, Input, Textarea } from '@/components/ui';
import { brandDot } from '@/components/records';
import { updateBrandAsyncThunk } from '@/redux/pagesSlices/productSlice';
import { mediaUrl } from '@/service/constants';
import { cn } from '@/utils/cn';
import CoverUploader from '@/pages/books/components/CoverUploader';

const fields = (b) => ({
  name: b.name || '',
  description: b.description || '',
  websiteUrl: b.websiteUrl || '',
  accentColor: b.accentColor || '',
  logoId: b.logoId || null,
  logoUrl: b.logoUrl || null,
});

/** One brand's editable details. Saved on its own. */
function BrandForm({ brand, canEdit }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState(() => fields(brand));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  useEffect(() => setForm(fields(brand)), [brand]);

  const original = fields(brand);
  const body = Object.fromEntries(
    ['name', 'description', 'websiteUrl', 'accentColor', 'logoId'].filter((k) => (form[k] ?? '') !== (original[k] ?? '')).map((k) => [k, typeof form[k] === 'string' ? form[k].trim() : form[k]])
  );
  const dirty = Object.keys(body).length > 0;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const save = async () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (form.websiteUrl && !/^https?:\/\/\S+$/i.test(form.websiteUrl)) e.websiteUrl = 'Must start with https://';
    if (form.accentColor && !/^#[0-9a-fA-F]{6}$/.test(form.accentColor)) e.accentColor = 'Hex color like #4067b1';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    await dispatch(updateBrandAsyncThunk({ id: brand.id, ...body }));
    setSaving(false);
  };

  const counts = brand.counts || {};
  return (
    <section className="rounded-2xl p-5 ring-1 ring-line" aria-label={brand.name}>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
          <span className={cn('size-2.5 rounded-full', brandDot(brand.slug))} style={form.accentColor ? { background: form.accentColor } : undefined} />
          {brand.name}
        </h3>
        <p className="text-xs text-muted tabular">
          {counts.total || 0} products · {counts.published || 0} on the website
        </p>
      </header>
      <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
        <div className="space-y-4">
          <Field label="Name" required error={errors.name}>
            <Input value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} />
          </Field>
          <Field label="Description" optional hint="Shown on the brand's section of the website">
            <Textarea rows={3} value={form.description} onChange={(e) => set({ description: e.target.value })} maxLength={2000} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_150px]">
            <Field label="Website page" optional error={errors.websiteUrl}>
              <Input type="url" value={form.websiteUrl} onChange={(e) => set({ websiteUrl: e.target.value })} placeholder="https://" />
            </Field>
            <Field label="Accent color" optional error={errors.accentColor}>
              <div className="flex items-center gap-2">
                <input type="color" value={form.accentColor || '#4067b1'} onChange={(e) => set({ accentColor: e.target.value })} className="h-10 w-11 shrink-0 cursor-pointer rounded-lg border border-line-strong bg-white p-1" aria-label={`Pick ${brand.name} accent color`} />
                <Input value={form.accentColor} onChange={(e) => set({ accentColor: e.target.value })} className="font-mono" placeholder="#4067b1" />
              </div>
            </Field>
          </div>
          {form.websiteUrl && (
            <a href={form.websiteUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-600 hover:underline">
              <ExternalLink className="size-3.5" /> Open the brand page
            </a>
          )}
        </div>
        <div className="space-y-3">
          <p className="text-[13px] font-medium text-navy-800">Logo</p>
          <div className="flex aspect-[3/2] items-center justify-center rounded-xl bg-mist-100 ring-1 ring-line">
            {form.logoUrl ? <img src={mediaUrl(form.logoUrl)} alt={`${brand.name} logo`} className="max-h-full max-w-full object-contain p-3" /> : <span className="text-xs text-subtle">No logo</span>}
          </div>
          {canEdit && (
            <CoverUploader
              hasCover={!!form.logoId}
              hint="PNG or WebP with a transparent background, up to 4 MB"
              onUploaded={(media) => set({ logoId: media.id, logoUrl: media.url })}
              onRemove={() => set({ logoId: null, logoUrl: null })}
            />
          )}
        </div>
      </fieldset>
      {canEdit && (
        <div className="mt-4 flex justify-end">
          <Button size="sm" variant="accent" icon={Save} loading={saving} disabled={!dirty} onClick={save}>
            Save {brand.name}
          </Button>
        </div>
      )}
    </section>
  );
}

export default function BrandsDrawer({ open, onClose, canEdit }) {
  const brands = useSelector((s) => s.products.brands);
  return (
    <Drawer open={open} onClose={onClose} width="max-w-3xl" title="Brands" description="AirGuard, King Hydrogen and Arcane Herb. Every product belongs to one of them.">
      <div className="space-y-5">
        {brands.map((b) => (
          <BrandForm key={b.id} brand={b} canEdit={canEdit} />
        ))}
      </div>
    </Drawer>
  );
}
