import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Archive, ArchiveRestore, Check, CircleAlert, MailCheck, RefreshCw, Save } from 'lucide-react';
import { Avatar, Button, Checkbox, Drawer, Field, Input, SearchInput, Switch, Textarea } from '@/components/ui';
import { checkInboxEmailAsyncThunk, createInboxAsyncThunk, getInboxesAsyncThunk, updateInboxAsyncThunk } from '@/redux/pagesSlices/inquirySlice';
import { useStaff } from '@/hooks/useStaff';
import { cn } from '@/utils/cn';
import { INBOX_COLORS, INBOX_ICONS, InboxTile } from './inboxLook';

const EMPTY = { name: '', description: '', icon: 'inbox', color: 'navy', isPublic: false, autoAssign: true, createsDeals: false, memberIds: [] };
const fromInbox = (b) => (b ? { name: b.name, description: b.description || '', icon: b.icon, color: b.color, isPublic: b.isPublic, autoAssign: b.autoAssign, createsDeals: !!b.createsDeals, memberIds: (b.members || []).map((m) => m.id) } : EMPTY);

/** How the email inbox gets its mail: the CRM reads a mailbox over IMAP (passwords are never shown). */
function EmailSetup({ status }) {
  const dispatch = useDispatch();
  const checking = useSelector((s) => s.inquiries.loadings.checkInboxEmail);
  const imap = status?.imap;
  if (!imap) return null;

  if (!imap.configured) {
    return (
      <section className="space-y-2 rounded-xl bg-amber-50 p-4 text-[13px] ring-1 ring-amber-200">
        <p className="flex items-center gap-1.5 font-semibold text-amber-900">
          <CircleAlert className="size-4" /> No mailbox connected yet
        </p>
        <p className="text-navy-700">
          Set <code className="font-mono">IMAP_USER</code> and <code className="font-mono">IMAP_PASSWORD</code> on the server (the mailbox address and its password, e.g. on Hostinger), then restart it. New mail in that mailbox becomes inquiries here.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-2 rounded-xl bg-emerald-50 p-4 text-[13px] ring-1 ring-emerald-200">
      <p className="flex items-center gap-1.5 font-semibold text-emerald-800">
        <MailCheck className="size-4" /> Reading {imap.user} over IMAP
      </p>
      <p className="text-navy-700">
        Unread mail in {imap.mailbox} on {imap.host} becomes inquiries here, then it's marked as read in the mailbox.{' '}
        {imap.pollMinutes ? `Checked every ${imap.pollMinutes} min.` : 'Checked whenever the scheduler calls the check address, or when you press the button.'}
        {status.replyAddress && ` Replies to customers come back to ${status.replyAddress}.`}
      </p>
      <Button size="sm" variant="secondary" icon={RefreshCw} loading={checking} onClick={() => dispatch(checkInboxEmailAsyncThunk())}>
        Check for new email now
      </Button>
    </section>
  );
}

/** Create an inbox (inbox = null) or edit one: details, website form, auto-assign and team. */
export default function InboxSettingsDrawer({ open, inbox, onClose, onCreated }) {
  const dispatch = useDispatch();
  const { loadings, inboundEmail } = useSelector((s) => s.inquiries);
  const { staff } = useStaff('inquiries:update');
  const [form, setForm] = useState(EMPTY);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm(fromInbox(inbox));
      setQuery('');
      setError('');
    }
  }, [open, inbox?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const toggleMember = (id) => set({ memberIds: form.memberIds.includes(id) ? form.memberIds.filter((m) => m !== id) : [...form.memberIds, id] });
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return staff.filter((u) => !q || `${u.fullName} ${u.email} ${u.jobTitle || ''} ${u.role?.name || ''}`.toLowerCase().includes(q));
  }, [staff, query]);

  const save = async () => {
    if (form.name.trim().length < 2) return setError('Give the inbox a name');
    const r = await dispatch(inbox ? updateInboxAsyncThunk({ id: inbox.id, ...form }) : createInboxAsyncThunk(form));
    if (r.error) return undefined;
    dispatch(getInboxesAsyncThunk());
    if (!inbox) onCreated?.(r.payload);
    onClose();
    return undefined;
  };

  const setActive = async (isActive) => {
    const r = await dispatch(updateInboxAsyncThunk({ id: inbox.id, isActive }));
    if (!r.error) {
      dispatch(getInboxesAsyncThunk());
      onClose();
    }
  };

  const saving = loadings.createInbox || loadings.updateInbox;
  const preview = { ...form };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-xl"
      title={inbox ? `${inbox.name} settings` : 'New inbox'}
      description={inbox ? 'Who works this inbox and how new inquiries are handed out.' : 'Add an inbox for another kind of inquiry. It appears in the Inquiries menu straight away.'}
      footer={
        <>
          {inbox && (
            <Button variant="ghost" icon={inbox.isActive ? Archive : ArchiveRestore} className="mr-auto" onClick={() => setActive(!inbox.isActive)} loading={loadings.updateInbox}>
              {inbox.isActive ? 'Archive inbox' : 'Restore inbox'}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="accent" icon={Save} loading={saving} onClick={save}>
            {inbox ? 'Save settings' : 'Create inbox'}
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <section className="flex items-start gap-4">
          <InboxTile inbox={preview} size="lg" />
          <div className="min-w-0 flex-1 space-y-4">
            <Field label="Name" required error={error}>
              <Input value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} placeholder="e.g. Clinic installations" />
            </Field>
            <Field label="What goes here" optional hint="Helps the team route inquiries to the right inbox">
              <Textarea rows={2} value={form.description} onChange={(e) => set({ description: e.target.value })} maxLength={300} />
            </Field>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <Field label="Icon">
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Icon">
              {Object.entries(INBOX_ICONS).map(([key, Icon]) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={form.icon === key}
                  aria-label={key}
                  onClick={() => set({ icon: key })}
                  className={cn('flex size-8 cursor-pointer items-center justify-center rounded-lg ring-1 transition-colors', form.icon === key ? 'bg-navy-900 text-white ring-navy-900' : 'text-navy-600 ring-line hover:bg-mist-100')}
                >
                  <Icon className="size-4" />
                </button>
              ))}
            </div>
          </Field>
          <Field label="Color">
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Color">
              {Object.entries(INBOX_COLORS).map(([key, cls]) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={form.color === key}
                  aria-label={key}
                  onClick={() => set({ color: key })}
                  className={cn('flex size-8 cursor-pointer items-center justify-center rounded-full ring-2 transition-shadow', cls, form.color === key ? 'ring-navy-900' : 'ring-transparent')}
                >
                  {form.color === key && <Check className="size-4" />}
                </button>
              ))}
            </div>
          </Field>
        </section>

        <section className="space-y-3">
          <Switch checked={form.autoAssign} onChange={(v) => set({ autoAssign: v })} label="Assign new inquiries automatically" description="Each new inquiry goes to the next team member in turn. Managers can still reassign." />
          <Switch checked={form.createsDeals} onChange={(v) => set({ createsDeals: v })} label="Open a sales deal for website inquiries" description="Each website inquiry here becomes a deal in the sales pipeline (or joins the customer's open deal for that brand)." />
          <Switch checked={form.isPublic} onChange={(v) => set({ isPublic: v })} label="Offer on the website contact form" description="Visitors can pick this topic when they send a message." />
        </section>

        {inbox?.receivesEmail && <EmailSetup status={inboundEmail} />}

        <section className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[13px] font-semibold text-ink">Team</p>
              <p className="text-xs text-muted">
                {form.memberIds.length ? `${form.memberIds.length} ${form.memberIds.length === 1 ? 'person' : 'people'} share new inquiries` : 'No one yet. New inquiries stay unassigned until someone takes them.'}
              </p>
            </div>
            {staff.length > 6 && (
              <div className="w-48">
                <SearchInput value={query} onChange={setQuery} placeholder="Find someone…" aria-label="Find team member" />
              </div>
            )}
          </div>
          <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-xl ring-1 ring-line">
            {shown.map((u) => (
              <li key={u.id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-mist-50">
                  <Checkbox checked={form.memberIds.includes(u.id)} onChange={() => toggleMember(u.id)} aria-label={`Add ${u.fullName} to the team`} />
                  <Avatar user={u} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium text-ink">{u.fullName}</span>
                    <span className="block truncate text-xs text-muted">{[u.jobTitle, u.role?.name].filter(Boolean).join(' · ')}</span>
                  </span>
                </label>
              </li>
            ))}
            {!shown.length && <li className="px-3 py-4 text-center text-[13px] text-muted">No one with inquiry access matches.</li>}
          </ul>
          <p className="text-xs text-muted">Only active people whose role can work on inquiries are listed.</p>
        </section>
      </div>
    </Drawer>
  );
}
