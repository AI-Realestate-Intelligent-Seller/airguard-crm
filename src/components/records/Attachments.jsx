import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Download, ExternalLink, File, FileArchive, FileImage, FileSpreadsheet, FileText, FileWarning } from 'lucide-react';
import { getErrorMessage } from '@/helpers/apiError';
import { cn } from '@/utils/cn';

/** Images the browser can show safely (no SVG: it can carry scripts). */
const PREVIEW_IMAGES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif'];
/** Opened in a new tab (browser image / PDF viewers); everything else downloads. */
const canOpen = (type) => PREVIEW_IMAGES.includes(type) || type === 'application/pdf';

export const formatBytes = (bytes = 0) => (bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${Math.round(bytes / 102.4) / 10} KB` : `${Math.round(bytes / 104857.6) / 10} MB`);

const iconFor = (type = '', name = '') => {
  if (type.startsWith('image/')) return FileImage;
  if (type === 'application/pdf' || type.startsWith('text/') || /\.(docx?|rtf|odt)$/i.test(name)) return FileText;
  if (/sheet|excel|csv/.test(type) || /\.(xlsx?|csv|ods)$/i.test(name)) return FileSpreadsheet;
  if (/zip|compressed|rar|tar|7z/.test(type)) return FileArchive;
  return File;
};

/** Fetch the file with the user's session (attachments aren't public) and hand it to the browser. */
const useFile = (load) => async (attachment, { open = false } = {}) => {
  try {
    const { data } = await load(attachment);
    const url = URL.createObjectURL(new Blob([data], { type: open ? attachment.mimeType : 'application/octet-stream' }));
    if (open) {
      window.open(url, '_blank', 'noopener');
    } else {
      const a = document.createElement('a');
      a.href = url;
      a.download = attachment.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (err) {
    toast.error(getErrorMessage(err));
  }
};

function ImageThumb({ attachment, load, onOpen }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let url;
    let cancelled = false;
    load(attachment)
      .then(({ data }) => {
        if (cancelled) return;
        url = URL.createObjectURL(new Blob([data], { type: attachment.mimeType }));
        setSrc(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [attachment.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <button type="button" onClick={onOpen} className="block size-20 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-mist-100 ring-1 ring-line hover:ring-brand-300" aria-label={`Open ${attachment.filename}`}>
      {src ? <img src={src} alt="" className="size-full object-cover" /> : <FileImage className="m-auto size-5 text-subtle" />}
    </button>
  );
}

/**
 * Files on a received email. `load(attachment)` returns the API response with a Blob body.
 * Images get a thumbnail; images and PDFs open in a tab; everything else downloads.
 */
export default function Attachments({ attachments = [], load, align = 'left' }) {
  const fetchFile = useFile(load);
  if (!attachments.length) return null;
  const images = attachments.filter((a) => a.available && PREVIEW_IMAGES.includes(a.mimeType) && a.size <= 4 * 1048576);
  return (
    <div className={cn('mt-2 space-y-2', align === 'right' && 'flex flex-col items-end')} aria-label="Attachments">
      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((a) => (
            <ImageThumb key={a.id} attachment={a} load={load} onOpen={() => fetchFile(a, { open: true })} />
          ))}
        </div>
      )}
      <ul className="flex max-w-full flex-wrap gap-2">
        {attachments.map((a) => {
          const Icon = a.available ? iconFor(a.mimeType, a.filename) : FileWarning;
          return (
            <li key={a.id} className={cn('flex max-w-[280px] items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 text-left ring-1', a.available ? 'ring-line' : 'ring-amber-200 bg-amber-50/60')} title={a.skippedReason || a.filename}>
              <Icon className={cn('size-4 shrink-0', a.available ? 'text-navy-500' : 'text-amber-600')} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-medium text-ink">{a.filename}</span>
                <span className={cn('block truncate text-[11px]', a.available ? 'text-muted' : 'text-amber-800')}>{a.available ? formatBytes(a.size) : `${formatBytes(a.size)} · not imported`}</span>
              </span>
              {a.available && canOpen(a.mimeType) && (
                <button type="button" onClick={() => fetchFile(a, { open: true })} className="cursor-pointer rounded p-1 text-subtle hover:bg-mist-100 hover:text-ink" aria-label={`Open ${a.filename}`}>
                  <ExternalLink className="size-3.5" />
                </button>
              )}
              {a.available && (
                <button type="button" onClick={() => fetchFile(a)} className="cursor-pointer rounded p-1 text-subtle hover:bg-mist-100 hover:text-ink" aria-label={`Download ${a.filename}`}>
                  <Download className="size-3.5" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
