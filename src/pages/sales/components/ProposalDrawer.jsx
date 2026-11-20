import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { CalendarClock, FileText, Paperclip, Save, Send, X } from 'lucide-react';
import { Button, Checkbox, Drawer, Field, IconButton, Input, SegmentedControl, Switch, Textarea } from '@/components/ui';
import { EmailListInput, formatBytes, personName } from '@/components/records';
import { ApiRequests } from '@/service/ApiRequests';
import { getErrorMessage } from '@/helpers/apiError';
import { FOLLOW_UP_PRESETS } from '@/pages/inquiries/components/FollowUp';
import { formatSlot, toLocalInput } from '@/utils/format';
import { cn } from '@/utils/cn';
import { money } from '../salesUtils';

const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.txt,.csv';
const MAX_BYTES = 4 * 1024 * 1024;
export const MAX_FILES = 5;

const customersOf = (deal) => (deal.contacts?.length ? deal.contacts : [deal.contact]).filter(Boolean);

const fresh = (deal, proposal) => {
  if (proposal) {
    return {
      subject: proposal.subject,
      message: proposal.message,
      recipientIds: proposal.recipientIds,
      cc: proposal.cc || [],
      includeProducts: proposal.includeProducts,
      files: proposal.files || [],
      when: proposal.status === 'scheduled' ? 'later' : 'now',
      sendAt: proposal.scheduledAt ? toLocalInput(proposal.scheduledAt) : toLocalInput(FOLLOW_UP_PRESETS[0].date()),
    };
  }
  const people = customersOf(deal).filter((c) => c.email);
  const greeting = people.length === 1 ? `Hi ${people[0].firstName},` : people.length ? `Hi ${people.map((c) => c.firstName).join(' and ')},` : 'Hi,';
  return {
    subject: `Proposal: ${deal.title}`,
    message: `${greeting}\n\n`,
    recipientIds: people.map((c) => c.id),
    cc: [],
    includeProducts: (deal.items || []).length > 0,
    files: [],
    when: 'now',
    sendAt: toLocalInput(FOLLOW_UP_PRESETS[0].date()),
  };
};

/**
 * Write a proposal for a deal: message, which customers get it, the deal's products and prices
 * (optional), attached files. Send it now, schedule a date and time (it goes out automatically),
 * or keep a draft. `proposal` = editing an unsent one.
 */
export default function ProposalDrawer({ open, onClose, deal, proposal, onSaved }) {
  const [form, setForm] = useState(() => fresh(deal, proposal));
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(null);
  const [saving, setSaving] = useState(null); // 'draft' | 'send'
  const input = useRef(null);
  const latest = useRef(form.files);
  latest.current = form.files;

  useEffect(() => {
    if (open) {
      setForm(fresh(deal, proposal));
      setErrors({});
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const customers = customersOf(deal);
  const later = form.when === 'later';

  const upload = async (list) => {
    const files = [...(list || [])];
    const room = MAX_FILES - latest.current.length;
    if (room <= 0) return toast.error(`Attach up to ${MAX_FILES} files`);
    const valid = files.filter((f) => (f.size > MAX_BYTES ? (toast.error(`${f.name}: files must be 4 MB or smaller`), false) : true)).slice(0, room);
    for (const [i, file] of valid.entries()) {
      setUploading(`${i + 1} of ${valid.length}`);
      try {
        const { data } = await ApiRequests.uploadProposalFile(deal.id, file);
        latest.current = [...latest.current, data];
        set({ files: latest.current });
      } catch (err) {
        toast.error(`${file.name}: ${getErrorMessage(err)}`);
      }
    }
    setUploading(null);
    if (input.current) input.current.value = '';
    return null;
  };

  const save = async (mode) => {
    const e = {};
    if (!form.subject.trim()) e.subject = 'Add a subject';
    if (!form.message.trim() || form.message.trim().length < 3) e.message = 'Write the message';
    if (!form.recipientIds.length) e.recipients = 'Choose who gets it';
    if (mode !== 'draft' && later) {
      if (!form.sendAt) e.sendAt = 'Pick a date and time';
      else if (new Date(form.sendAt) <= new Date()) e.sendAt = 'Pick a time in the future';
    }
    setErrors(e);
    if (Object.keys(e).length) return;
    const body = {
      subject: form.subject.trim(),
      message: form.message.trim(),
      recipientIds: form.recipientIds,
      cc: form.cc,
      includeProducts: form.includeProducts,
      fileIds: form.files.map((f) => f.id),
      ...(mode === 'draft' ? { draft: true } : later ? { sendAt: new Date(form.sendAt).toISOString() } : { sendAt: null }),
    };
    setSaving(mode);
    try {
      const { data } = proposal ? await ApiRequests.updateProposal(deal.id, proposal.id, body) : await ApiRequests.createProposal(deal.id, body);
      if (data.status === 'sent') toast.success(`Proposal sent to ${data.sentTo.join(', ')}`);
      else if (data.status === 'scheduled') toast.success(`Proposal scheduled for ${formatSlot(data.scheduledAt)}`);
      else if (data.status === 'failed') toast.error(`Proposal not sent: ${data.error}`);
      else toast.success('Draft saved');
      onSaved?.(data);
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(null);
    }
  };

  const toggleRecipient = (id, on) => set({ recipientIds: on ? [...form.recipientIds, id] : form.recipientIds.filter((x) => x !== id) });
  const productCount = (deal.items || []).length;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-2xl"
      title={proposal ? `Edit ${proposal.reference}` : 'New proposal'}
      description="Emailed to the customers you choose, from you: their replies come to your inbox."
      footer={
        <>
          <Button variant="secondary" icon={Save} loading={saving === 'draft'} disabled={!!saving || !!uploading} onClick={() => save('draft')} className="mr-auto">
            Save draft
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="accent" icon={later ? CalendarClock : Send} loading={saving === 'send'} disabled={!!saving || !!uploading} onClick={() => save('send')}>
            {later ? 'Schedule' : 'Send now'}
          </Button>
        </>
      }
    >
      <form onSubmit={(e) => e.preventDefault()} className="space-y-6">
        <section className="space-y-2" aria-label="Recipients">
          <p className="text-[13px] font-medium text-navy-800">
            Send to <span className="text-danger-600" aria-hidden>*</span>
          </p>
          <ul className="divide-y divide-line rounded-xl px-3 ring-1 ring-line">
            {customers.map((c) => (
              <li key={c.id} className="py-2.5">
                <Checkbox
                  checked={form.recipientIds.includes(c.id)}
                  onChange={(v) => toggleRecipient(c.id, v)}
                  disabled={!c.email}
                  label={personName(c)}
                  description={c.email || 'No email address: add one on the customer to include them'}
                />
              </li>
            ))}
          </ul>
          {errors.recipients && <p className="text-xs font-medium text-danger-700">{errors.recipients}</p>}
          <EmailListInput label="Cc (optional)" value={form.cc} onChange={(cc) => set({ cc })} max={10} placeholder="e.g. office@practice.com" />
        </section>

        <Field label="Subject" required error={errors.subject}>
          <Input value={form.subject} onChange={(e) => set({ subject: e.target.value })} maxLength={200} error={errors.subject} />
        </Field>
        <Field label="Message" required error={errors.message} hint="Your name and job title are added below it.">
          <Textarea rows={8} value={form.message} onChange={(e) => set({ message: e.target.value })} maxLength={20000} error={errors.message} />
        </Field>

        <Switch
          checked={form.includeProducts}
          onChange={(v) => set({ includeProducts: v })}
          disabled={!productCount}
          label="List the deal's products and prices"
          description={productCount ? `${productCount} ${productCount === 1 ? 'product' : 'products'} · ${money(deal.value, deal.currency)} total` : 'Add products to the deal to include them'}
        />

        <section className="space-y-2" aria-label="Attachments">
          <p className="flex items-center justify-between text-[13px] font-medium text-navy-800">
            <span>Attachments</span>
            <span className="text-xs font-normal text-muted">
              {form.files.length}/{MAX_FILES} · PDF, Word, Excel, PowerPoint, images · up to 4 MB each
            </span>
          </p>
          {form.files.length > 0 && (
            <ul className="divide-y divide-line rounded-xl px-3 ring-1 ring-line">
              {form.files.map((f) => (
                <li key={f.id} className="flex items-center gap-2.5 py-2 text-[13px]">
                  <FileText className="size-4 shrink-0 text-navy-400" />
                  <span className="min-w-0 flex-1 truncate font-medium text-ink">{f.filename}</span>
                  <span className="text-xs text-muted tabular">{formatBytes(f.size)}</span>
                  <IconButton icon={X} size="xs" label={`Remove ${f.filename}`} onClick={() => set({ files: form.files.filter((x) => x.id !== f.id) })} />
                </li>
              ))}
            </ul>
          )}
          <input ref={input} type="file" accept={ACCEPT} multiple className="hidden" onChange={(e) => upload(e.target.files)} data-testid="proposal-files" />
          <Button size="sm" variant="secondary" icon={Paperclip} loading={!!uploading} disabled={form.files.length >= MAX_FILES} onClick={() => input.current?.click()}>
            {uploading ? `Uploading ${uploading}…` : 'Attach files'}
          </Button>
        </section>

        <section className="space-y-3 rounded-xl p-4 ring-1 ring-line" aria-label="When to send">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] font-medium text-navy-800">When</p>
            <SegmentedControl
              aria-label="When to send"
              items={[
                { value: 'now', label: 'Send now' },
                { value: 'later', label: 'Schedule' },
              ]}
              value={form.when}
              onChange={(v) => set({ when: v })}
            />
          </div>
          {later && (
            <>
              <Field label="Date and time" error={errors.sendAt} hint="Your time zone. It goes out automatically; you can change or cancel it until then.">
                <Input type="datetime-local" value={form.sendAt} onChange={(e) => set({ sendAt: e.target.value })} error={errors.sendAt} aria-label="Send at" />
              </Field>
              <div className="flex flex-wrap gap-1.5">
                {FOLLOW_UP_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => set({ sendAt: toLocalInput(p.date()) })}
                    className={cn('cursor-pointer rounded-full bg-mist-100 px-2.5 py-1 text-[12px] font-medium text-navy-700 ring-1 ring-line hover:bg-mist-200')}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      </form>
    </Drawer>
  );
}
