import { useRef, useState } from 'react';
import { ImageUp, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui';
import { ApiRequests } from '@/service/ApiRequests';
import { getErrorMessage } from '@/helpers/apiError';
import { cn } from '@/utils/cn';

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
const MAX = 4 * 1024 * 1024;

/** Drop or pick an image → uploads it and returns the media record via onUploaded({ id, url }). */
export default function CoverUploader({ hasCover, onUploaded, onRemove, disabled, hint = 'Portrait 2:3, JPG/PNG/WebP, up to 4 MB' }) {
  const input = useRef(null);
  const [drag, setDrag] = useState(false);
  const [progress, setProgress] = useState(null);

  const upload = async (file) => {
    if (!file) return;
    if (!ACCEPT.includes(file.type)) return toast.error('Use a JPG, PNG, WebP, AVIF or GIF image');
    if (file.size > MAX) return toast.error('Image must be 4 MB or smaller');
    setProgress(0);
    try {
      const { data } = await ApiRequests.uploadImage(file, (e) => e.total && setProgress(Math.round((e.loaded / e.total) * 100)));
      onUploaded(data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setProgress(null);
      if (input.current) input.current.value = '';
    }
    return undefined;
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        if (!disabled) upload(e.dataTransfer.files?.[0]);
      }}
      className={cn('rounded-xl border-2 border-dashed px-4 py-4 text-center transition-colors', drag ? 'border-brand-400 bg-brand-50' : 'border-line-strong bg-surface-muted/60')}
    >
      <input ref={input} type="file" accept={ACCEPT.join(',')} className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      {progress !== null ? (
        <div className="space-y-2 py-1">
          <p className="text-[13px] font-medium text-navy-700">Uploading… {progress}%</p>
          <div className="mx-auto h-1.5 w-40 overflow-hidden rounded-full bg-mist-300">
            <div className="h-full rounded-full bg-brand-500 transition-[width]" style={{ width: `${progress}%` }} />
          </div>
        </div>
      ) : (
        <>
          <p className="text-[13px] text-navy-700">
            <ImageUp className="mr-1 inline size-4 align-[-3px] text-navy-500" />
            Drop a cover image here or
          </p>
          <div className="mt-2 flex justify-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => input.current?.click()} disabled={disabled}>
              {hasCover ? 'Replace cover' : 'Choose image'}
            </Button>
            {hasCover && (
              <Button size="sm" variant="danger-ghost" icon={Trash2} onClick={onRemove} disabled={disabled}>
                Remove
              </Button>
            )}
          </div>
          <p className="mt-2 text-[11.5px] text-subtle">{hint}</p>
        </>
      )}
    </div>
  );
}
