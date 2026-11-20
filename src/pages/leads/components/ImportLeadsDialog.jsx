import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, Download, FileUp, Upload } from 'lucide-react';
import { Button, Field, Modal, ModalBody, ModalFooter, Select } from '@/components/ui';
import { StaffSelect, brandDot } from '@/components/records';
import { ApiRequests } from '@/service/ApiRequests';
import { getErrorMessage } from '@/helpers/apiError';
import { useOptions } from '@/hooks/useOptions';
import { cn } from '@/utils/cn';

/** A whole file can be big; it goes up in batches so progress shows and no request runs long. */
export const MAX_ROWS = 10000;
export const BATCH_SIZE = 250;

/** "about 40 s left" / "about 2 min left" */
const timeLeft = (ms) => {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const s = Math.ceil(ms / 1000);
  return s < 60 ? `about ${s} s left` : `about ${Math.ceil(s / 60)} min left`;
};

/** Lead fields a CSV column can fill, with the header names we recognise for each. */
export const FIELDS = [
  { value: 'firstName', label: 'First name', aliases: ['first name', 'firstname', 'first', 'given name'] },
  { value: 'lastName', label: 'Last name', aliases: ['last name', 'lastname', 'last', 'surname', 'family name'] },
  { value: 'fullName', label: 'Full name', aliases: ['name', 'full name', 'contact', 'contact name'] },
  { value: 'email', label: 'Email', aliases: ['email', 'e-mail', 'email address', 'mail'] },
  { value: 'phone', label: 'Phone', aliases: ['phone', 'mobile', 'telephone', 'phone number', 'cell'] },
  { value: 'organizationName', label: 'Practice / company', aliases: ['company', 'organization', 'organisation', 'practice', 'clinic', 'business', 'company name'] },
  { value: 'jobTitle', label: 'Job title', aliases: ['title', 'job title', 'role', 'position'] },
  { value: 'brand', label: 'Brand', aliases: ['brand'] },
  { value: 'interest', label: 'Interested in', aliases: ['interest', 'interested in', 'product', 'products'] },
  { value: 'notes', label: 'Notes', aliases: ['notes', 'note', 'comments', 'comment'] },
];

/** RFC 4180-style CSV: quoted fields, "" escapes, commas / newlines inside quotes, CRLF, BOM. */
export const parseCsv = (text) => {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
};

/** Header → field (or '' to ignore), by name. */
export const guessMapping = (headers) => {
  const used = new Set();
  const norm = (v) => v.trim().toLowerCase().replace(/[_\-\s]+/g, ' ');
  return headers.map((h) => {
    const key = norm(h);
    const field = FIELDS.find((f) => !used.has(f.value) && f.aliases.some((a) => norm(a) === key));
    if (field) used.add(field.value);
    return field?.value || '';
  });
};

/** CSV rows + column mapping → API rows (a full name is split when first / last aren't given). */
export const toLeadRows = (rows, mapping) =>
  rows.map((cells) => {
    const out = {};
    mapping.forEach((field, i) => {
      const v = (cells[i] || '').trim();
      if (field && v) out[field] = v;
    });
    if (out.fullName) {
      const [first, ...rest] = out.fullName.split(/\s+/);
      out.firstName = out.firstName || first;
      out.lastName = out.lastName || rest.join(' ') || undefined;
    }
    delete out.fullName;
    return out;
  });

const TEMPLATE = 'First name,Last name,Email,Phone,Practice,Job title,Brand,Interested in,Notes\nNadia,Shah,nadia@example.com,+1 312 555 0100,Smile Dental,Practice owner,AirGuard,AirGuard XP for 3 operatories,Met at a trade show\n';

const downloadTemplate = () => {
  const url = URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'leads-template.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};

/** Upload a CSV, check the columns, then import. People who already have an open lead are skipped. */
export default function ImportLeadsDialog({ open, onClose, onImported }) {
  const brands = useOptions('brands');
  const sources = useOptions('leadSources');
  const input = useRef(null);
  const [file, setFile] = useState(null); // { name, headers, rows }
  const [mapping, setMapping] = useState([]);
  const [defaults, setDefaults] = useState({ source: 'import', brand: '', ownerId: null });
  const [result, setResult] = useState(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(null); // { done, total, created, skipped, startedAt }
  const stop = useRef(false);
  const [error, setError] = useState('');

  const reset = () => {
    setFile(null);
    setMapping([]);
    setResult(null);
    setError('');
    if (input.current) input.current.value = '';
  };
  const close = () => {
    stop.current = true; // a running import finishes its current batch and stops
    reset();
    onClose();
  };

  const read = async (f) => {
    if (!f) return;
    setError('');
    setResult(null);
    if (!/\.csv$/i.test(f.name) && f.type !== 'text/csv') return setError('Choose a .csv file (in Excel or Google Sheets: File → Download / Save as → CSV)');
    const all = parseCsv(await f.text());
    if (all.length < 2) return setError('The file needs a header row and at least one person');
    const [headers, ...rows] = all;
    if (rows.length > MAX_ROWS) return setError(`Import up to ${MAX_ROWS.toLocaleString('en-US')} people at a time; this file has ${rows.length.toLocaleString('en-US')}`);
    setFile({ name: f.name, headers, rows });
    setMapping(guessMapping(headers));
    return null;
  };

  const mapped = new Set(mapping.filter(Boolean));
  const canImport = file && (mapped.has('firstName') || mapped.has('fullName') || mapped.has('email')) && (mapped.has('email') || mapped.has('phone'));

  const run = async () => {
    const rows = toLeadRows(file.rows, mapping);
    const total = rows.length;
    const startedAt = Date.now();
    const sum = { total, created: 0, skipped: [], stopped: false, failed: null };
    stop.current = false;
    setImporting(true);
    setProgress({ done: 0, total, created: 0, skipped: 0, startedAt });
    for (let offset = 0; offset < total; offset += BATCH_SIZE) {
      if (stop.current) {
        sum.stopped = true;
        break;
      }
      try {
        const { data } = await ApiRequests.importLeads({
          rows: rows.slice(offset, offset + BATCH_SIZE),
          offset,
          source: defaults.source,
          brand: defaults.brand || null,
          ownerId: defaults.ownerId,
        });
        sum.created += data.created;
        sum.skipped.push(...data.skipped);
      } catch (err) {
        // earlier batches are saved; say where it stopped so the rest can be imported again
        sum.failed = { row: offset + 1, message: getErrorMessage(err) };
        break;
      }
      setProgress({ done: Math.min(total, offset + BATCH_SIZE), total, created: sum.created, skipped: sum.skipped.length, startedAt });
    }
    setImporting(false);
    setProgress(null);
    setResult(sum);
    if (sum.created) {
      toast.success(`${sum.created} ${sum.created === 1 ? 'lead' : 'leads'} imported`);
      onImported?.();
    }
    if (sum.failed) toast.error(`Stopped at row ${sum.failed.row + 1}: ${sum.failed.message}`);
  };

  const preview = file ? toLeadRows(file.rows.slice(0, 3), mapping) : [];
  return (
    <Modal open={open} onClose={close} size="lg" icon={FileUp} title="Import leads from CSV" description="One person per row. Existing customers are matched by email; people who already have an open lead are skipped.">
      <ModalBody className="space-y-5">
        {progress ? (
          <div className="space-y-3 py-2" role="status" aria-label="Import progress">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[14px] font-semibold text-ink">
                Importing… {progress.done} of {progress.total}
              </p>
              <p className="text-[12.5px] text-muted tabular">
                {progress.done ? timeLeft(((Date.now() - progress.startedAt) / progress.done) * (progress.total - progress.done)) : 'starting…'}
              </p>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-mist-200">
              <div className="h-full rounded-full bg-brand-500 transition-[width] duration-300" style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }} />
            </div>
            <p className="text-[12.5px] text-muted tabular">
              {progress.created} added · {progress.skipped} skipped so far. Stopping keeps what's already imported.
            </p>
          </div>
        ) : result ? (
          <div className="space-y-3">
            <p className="flex items-center gap-2 text-[14px] font-semibold text-ink">
              <CheckCircle2 className="size-5 text-emerald-600" /> {result.created} of {result.total} imported
            </p>
            {result.stopped && <p className="text-[13px] text-amber-800">You stopped the import; the rest of the file wasn't sent.</p>}
            {result.failed && (
              <p className="text-[13px] font-medium text-danger-700">
                Stopped at row {result.failed.row + 1}: {result.failed.message}. Rows before it are saved; import the rest again.
              </p>
            )}
            {result.skipped.length > 0 && (
              <div className="rounded-xl ring-1 ring-line">
                <p className="border-b border-line px-3 py-2 text-[12.5px] font-medium text-navy-700">{result.skipped.length} skipped</p>
                <ul className="max-h-56 divide-y divide-line overflow-y-auto text-[12.5px]" aria-label="Skipped rows">
                  {result.skipped.map((s) => (
                    <li key={s.row} className="flex gap-3 px-3 py-1.5">
                      <span className="w-14 shrink-0 text-muted tabular">Row {s.row + 1}</span>
                      <span className="text-ink">{s.reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : !file ? (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              read(e.dataTransfer.files?.[0]);
            }}
            className="rounded-xl border-2 border-dashed border-line-strong bg-surface-muted/60 px-4 py-8 text-center"
          >
            <input ref={input} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => read(e.target.files?.[0])} data-testid="csv-input" />
            <p className="text-[13px] text-navy-700">Drop a CSV file here or</p>
            <div className="mt-2 flex justify-center gap-2">
              <Button size="sm" variant="secondary" icon={Upload} onClick={() => input.current?.click()}>
                Choose file
              </Button>
              <Button size="sm" variant="ghost" icon={Download} onClick={downloadTemplate}>
                Download a template
              </Button>
            </div>
            <p className="mt-2 text-[11.5px] text-subtle">Columns: first / last name (or name), email, phone, practice, job title, brand, interested in, notes. Up to {MAX_ROWS.toLocaleString('en-US')} rows.</p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] text-navy-700">
                <span className="font-semibold text-ink">{file.name}</span> · {file.rows.length} {file.rows.length === 1 ? 'person' : 'people'}
              </p>
              <Button size="sm" variant="ghost" onClick={reset}>
                Choose another file
              </Button>
            </div>
            <section aria-label="Columns" className="space-y-2">
              <p className="text-[13px] font-medium text-navy-800">Columns</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {file.headers.map((h, i) => (
                  <div key={`${h}-${i}`} className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 ring-1 ring-line">
                    <span className="min-w-0 flex-1 truncate text-[12.5px] text-navy-700" title={h}>
                      {h || `Column ${i + 1}`}
                    </span>
                    <Select
                      size="sm"
                      className="w-44"
                      aria-label={`Column ${h || i + 1}`}
                      value={mapping[i]}
                      onChange={(v) => setMapping(mapping.map((m, j) => (j === i ? v : m === v && v ? '' : m)))}
                      options={[{ value: '', label: 'Ignore' }, ...FIELDS.map(({ value, label }) => ({ value, label }))]}
                    />
                  </div>
                ))}
              </div>
              {!canImport && <p className="text-xs font-medium text-danger-700">Map a name column and an email or phone column.</p>}
            </section>
            {canImport && (
              <section aria-label="Preview" className="space-y-1.5">
                <p className="text-[13px] font-medium text-navy-800">First rows</p>
                <ul className="divide-y divide-line rounded-xl px-3 text-[12.5px] ring-1 ring-line">
                  {preview.map((r, i) => (
                    <li key={i} className="py-1.5">
                      <span className="font-medium text-ink">{[r.firstName, r.lastName].filter(Boolean).join(' ') || '—'}</span>
                      <span className="text-muted"> · {[r.email, r.phone, r.organizationName].filter(Boolean).join(' · ') || 'no contact details'}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section className="grid gap-3 sm:grid-cols-3">
              <Field label="Source">
                <Select value={defaults.source} onChange={(v) => setDefaults((d) => ({ ...d, source: v }))} options={sources} aria-label="Source for all" />
              </Field>
              <Field label="Brand" hint="When a row has none">
                <Select value={defaults.brand} onChange={(v) => setDefaults((d) => ({ ...d, brand: v }))} options={[{ value: '', label: 'Not sure yet' }, ...brands.map((b) => ({ ...b, dot: brandDot(b.value) }))]} aria-label="Default brand" />
              </Field>
              <Field label="Owner">
                <StaffSelect permission="leads:update" value={defaults.ownerId} onChange={(v) => setDefaults((d) => ({ ...d, ownerId: v }))} aria-label="Owner for all" />
              </Field>
            </section>
          </>
        )}
        {error && <p className={cn('text-[13px] font-medium text-danger-700')}>{error}</p>}
      </ModalBody>
      <ModalFooter>
        {progress ? (
          <Button variant="secondary" onClick={() => (stop.current = true)}>
            Stop after this batch
          </Button>
        ) : result ? (
          <>
            <Button variant="secondary" onClick={reset}>
              Import another file
            </Button>
            <Button variant="accent" onClick={close}>
              Done
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button variant="accent" icon={FileUp} loading={importing} disabled={!canImport} onClick={run}>
              {file ? `Import ${file.rows.length} ${file.rows.length === 1 ? 'person' : 'people'}` : 'Import'}
            </Button>
          </>
        )}
      </ModalFooter>
    </Modal>
  );
}
