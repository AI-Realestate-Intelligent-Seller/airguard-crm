import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, GripVertical, ImagePlus, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, IconButton, Input } from '@/components/ui';
import { ApiRequests } from '@/service/ApiRequests';
import { mediaUrl } from '@/service/constants';
import { getErrorMessage } from '@/helpers/apiError';
import { cn } from '@/utils/cn';

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
const MAX_BYTES = 4 * 1024 * 1024;
export const MAX_IMAGES = 20;

/**
 * A product's images, in display order. The first one is the main image (cards, website listing).
 * value: [{ key, mediaId, url, altText }]. Several files can be dropped or picked at once; they
 * upload one after another and are appended as each finishes.
 */
export default function ProductGallery({ value, onChange, disabled, productName }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const [uploading, setUploading] = useState(null); // { done, total, percent }
  const [drag, setDrag] = useState(null); // index being dragged
  const latest = useRef(value);
  latest.current = value;

  const move = (from, to) => {
    if (to < 0 || to >= value.length || from === to) return;
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  const upload = async (fileList) => {
    const files = [...(fileList || [])];
    if (!files.length) return;
    const room = MAX_IMAGES - latest.current.length;
    if (room <= 0) {
      toast.error(`A product can have up to ${MAX_IMAGES} images`);
      return;
    }
    const valid = files.filter((f) => {
      if (!ACCEPT.includes(f.type)) toast.error(`${f.name}: use a JPG, PNG, WebP, AVIF or GIF image`);
      else if (f.size > MAX_BYTES) toast.error(`${f.name}: images must be 4 MB or smaller`);
      else return true;
      return false;
    });
    if (valid.length > room) toast.warning(`Only the first ${room} image${room === 1 ? '' : 's'} were added (limit ${MAX_IMAGES})`);
    const queue = valid.slice(0, room);
    for (const [index, file] of queue.entries()) {
      setUploading({ done: index, total: queue.length, percent: 0 });
      try {
        const { data } = await ApiRequests.uploadImage(file, (e) => e.total && setUploading({ done: index, total: queue.length, percent: Math.round((e.loaded / e.total) * 100) }));
        // keep our own copy current: the next upload may finish before the parent re-renders
        latest.current = [...latest.current, { key: data.id, mediaId: data.id, url: data.url, altText: '' }];
        onChange(latest.current);
      } catch (err) {
        toast.error(`${file.name}: ${getErrorMessage(err)}`);
      }
    }
    setUploading(null);
    if (input.current) input.current.value = '';
  };

  const setAlt = (key, altText) => onChange(value.map((i) => (i.key === key ? { ...i, altText } : i)));
  const remove = (key) => onChange(value.filter((i) => i.key !== key));

  return (
    <div className="space-y-3">
      {value.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Product images">
          {value.map((img, index) => (
            <li
              key={img.key}
              draggable={!disabled}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move';
                setDrag(index);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (drag === null || drag === index) return;
                move(drag, index);
                setDrag(index);
              }}
              onDragEnd={() => setDrag(null)}
              className={cn(
                'group relative overflow-hidden rounded-xl bg-surface ring-1 transition-all',
                index === 0 ? 'ring-2 ring-brand-300' : 'ring-line',
                drag === index && 'scale-[0.98] opacity-50'
              )}
            >
              <div className="relative aspect-square bg-mist-100">
                <img src={mediaUrl(img.url)} alt={img.altText || productName || ''} className="size-full object-contain p-2" loading="lazy" />
                <span className="absolute top-2 left-2 flex items-center gap-1">
                  {index === 0 ? (
                    <Badge size="sm" tone="accent">
                      <Star className="size-3 fill-current" /> Main
                    </Badge>
                  ) : (
                    <Badge size="sm">{index + 1}</Badge>
                  )}
                </span>
                {!disabled && (
                  <>
                    <span className="absolute top-2 right-2 cursor-grab rounded-md bg-white/90 p-1 text-navy-600 opacity-0 shadow-sm transition-opacity group-hover:opacity-100 active:cursor-grabbing" aria-hidden>
                      <GripVertical className="size-3.5" />
                    </span>
                    <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                      <span className="flex gap-1 rounded-lg bg-white/95 p-0.5 shadow-sm">
                        <IconButton icon={ArrowLeft} size="xs" label={`Move image ${index + 1} earlier`} onClick={() => move(index, index - 1)} disabled={index === 0} />
                        <IconButton icon={ArrowRight} size="xs" label={`Move image ${index + 1} later`} onClick={() => move(index, index + 1)} disabled={index === value.length - 1} />
                        {index > 0 && <IconButton icon={Star} size="xs" label={`Make image ${index + 1} the main image`} onClick={() => move(index, 0)} />}
                      </span>
                      <span className="rounded-lg bg-white/95 p-0.5 shadow-sm">
                        <IconButton icon={Trash2} size="xs" label={`Remove image ${index + 1}`} onClick={() => remove(img.key)} className="text-danger-700" />
                      </span>
                    </div>
                  </>
                )}
              </div>
              <div className="border-t border-line p-2">
                <Input
                  size="sm"
                  value={img.altText}
                  onChange={(e) => setAlt(img.key, e.target.value)}
                  placeholder={productName ? `Alt text, e.g. ${productName}` : 'Alt text'}
                  aria-label={`Alt text for image ${index + 1}`}
                  maxLength={255}
                  disabled={disabled}
                  className="h-8 text-[12.5px]"
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {!disabled && (
        <div
          onDragOver={(e) => {
            if (drag !== null) return;
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            if (drag !== null) return;
            e.preventDefault();
            setOver(false);
            upload(e.dataTransfer.files);
          }}
          className={cn('rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors', over ? 'border-brand-400 bg-brand-50' : 'border-line-strong bg-surface-muted/60')}
        >
          <input ref={input} type="file" accept={ACCEPT.join(',')} multiple className="hidden" onChange={(e) => upload(e.target.files)} data-testid="gallery-input" />
          {uploading ? (
            <div className="space-y-2 py-1" role="status">
              <p className="text-[13px] font-medium text-navy-700">
                Uploading {uploading.done + 1} of {uploading.total}… {uploading.percent}%
              </p>
              <div className="mx-auto h-1.5 w-40 overflow-hidden rounded-full bg-mist-300">
                <div className="h-full rounded-full bg-brand-500 transition-[width]" style={{ width: `${uploading.percent}%` }} />
              </div>
            </div>
          ) : (
            <>
              <p className="text-[13px] text-navy-700">
                <ImagePlus className="mr-1 inline size-4 align-[-3px] text-navy-500" />
                Drop product photos here or
              </p>
              <div className="mt-2 flex justify-center">
                <Button size="sm" variant="secondary" onClick={() => input.current?.click()} disabled={value.length >= MAX_IMAGES}>
                  {value.length ? 'Add more images' : 'Choose images'}
                </Button>
              </div>
              <p className="mt-2 text-[11.5px] text-subtle">
                Several at once · JPG, PNG, WebP, AVIF or GIF · up to 4 MB each · {value.length}/{MAX_IMAGES}. Drag to reorder; the first is the main image.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
