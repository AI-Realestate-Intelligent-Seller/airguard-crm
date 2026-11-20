import { Fragment, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Info, Lock, Mail, MessageCircleReply, PhoneIncoming, Send, StickyNote, Users } from 'lucide-react';
import { Avatar, Button, Kbd, Select, Tabs, Textarea, Tooltip } from '@/components/ui';
import { dayLabel, formatDateTime, formatTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import { personName } from './PersonCell';
import EmailListInput from './EmailListInput';
import Attachments from './Attachments';

/**
 * Customer ↔ team conversation used by support tickets and inquiries.
 * Message: { id, authorType: customer | staff | system, author?, body, isInternal, createdAt, channel?,
 *            emailFrom?, emailCc?, emailBcc? } (email participants, inquiries only)
 */

/**
 * "Reply all": who to copy on the next reply, from the latest email in the thread. A staff reply
 * keeps its Cc; a received email adds its Cc and its sender when that isn't the customer.
 */
export const replyAllCc = (messages = [], customerEmail) => {
  const last = [...messages].reverse().find((m) => !m.isInternal && m.authorType !== 'system' && m.channel === 'email');
  if (!last) return [];
  const customer = (customerEmail || '').toLowerCase();
  const people = [...(last.emailCc || []), ...(last.authorType === 'customer' && last.emailFrom ? [last.emailFrom] : [])].map((e) => e.toLowerCase());
  return [...new Set(people)].filter((e) => e && e !== customer);
};

function Message({ message, contact, loadAttachment }) {
  if (message.authorType === 'system') {
    return (
      <li className="flex items-center gap-3 py-1 text-xs text-subtle">
        <span className="h-px flex-1 bg-line" />
        <span className="text-center">
          {message.body} · {formatTime(message.createdAt)}
        </span>
        <span className="h-px flex-1 bg-line" />
      </li>
    );
  }
  const customer = message.authorType === 'customer';
  const note = message.isInternal;
  // someone else on the thread (e.g. in Cc) wrote this one
  const otherSender = customer && message.emailFrom && message.emailFrom.toLowerCase() !== (contact?.email || '').toLowerCase() ? message.emailFrom : null;
  const author = customer ? (otherSender ? { firstName: otherSender } : contact) : message.author;
  return (
    <li className={cn('flex gap-3', !customer && 'flex-row-reverse')}>
      <Avatar user={author || { firstName: '?' }} size="sm" className="mt-5" />
      <div className={cn('max-w-[85%] min-w-0', !customer && 'items-end text-right')}>
        <p className={cn('mb-1 flex items-center gap-1.5 text-xs text-muted', !customer && 'justify-end')}>
          <span className="font-semibold text-navy-700">{otherSender || (customer ? personName(contact) : personName(author) || 'Team')}</span>
          {note && (
            <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-px text-[10.5px] font-semibold text-amber-800">
              <Lock className="size-2.5" /> Internal
            </span>
          )}
          {message.channel === 'email' && (
            <Tooltip content={customer ? 'Received by email' : 'Sent by email'}>
              <Mail className="size-3 text-subtle" aria-label="Email" />
            </Tooltip>
          )}
          <Tooltip content={formatDateTime(message.createdAt)}>
            <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
          </Tooltip>
        </p>
        <div
          className={cn(
            'inline-block rounded-2xl px-4 py-2.5 text-left text-[13.5px] leading-relaxed whitespace-pre-wrap break-words',
            customer && 'rounded-tl-sm bg-mist-100 text-ink ring-1 ring-mist-300',
            // our own replies: a light brand tint rather than solid navy, so long threads stay easy to read
            !customer && !note && 'rounded-tr-sm bg-brand-100 text-navy-900 ring-1 ring-brand-200',
            note && 'rounded-tr-sm border border-dashed border-amber-300 bg-amber-50 text-amber-950'
          )}
        >
          {message.body}
        </div>
        {message.attachments?.length > 0 && loadAttachment && <Attachments attachments={message.attachments} load={loadAttachment} align={customer ? 'left' : 'right'} />}
        {(message.emailCc?.length > 0 || message.emailBcc?.length > 0) && (
          <p className={cn('mt-1 flex flex-wrap items-center gap-x-2 text-[11.5px] text-muted', !customer && 'justify-end')}>
            <Users className="size-3 shrink-0" />
            {message.emailCc?.length > 0 && <span>Cc: {message.emailCc.join(', ')}</span>}
            {message.emailBcc?.length > 0 && <span>Bcc: {message.emailBcc.join(', ')}</span>}
          </p>
        )}
      </div>
    </li>
  );
}

/**
 * Messages oldest first, with sticky day separators; scrolls to the newest.
 * loadAttachment(attachment) → API response with a Blob (shows files on received emails).
 */
export function ConversationThread({ messages = [], contact, loadAttachment }) {
  const endRef = useRef(null);
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [messages.length]);

  let lastDay = null;
  return (
    <ol className="space-y-4 px-5 py-5">
      {messages.map((m) => {
        const day = dayLabel(m.createdAt);
        const showDay = day !== lastDay;
        lastDay = day;
        return (
          <Fragment key={m.id}>
            {showDay && (
              <li className="sticky top-0 z-[1] flex justify-center py-1">
                <span className="rounded-full bg-surface px-3 py-0.5 text-[11px] font-semibold text-navy-500 shadow-card ring-1 ring-line">{day}</span>
              </li>
            )}
            <Message message={m} contact={contact} loadAttachment={loadAttachment} />
          </Fragment>
        );
      })}
      <li ref={endRef} aria-hidden />
    </ol>
  );
}

const COMPOSER_MODES = [
  { value: 'reply', label: 'Reply to customer', icon: MessageCircleReply },
  { value: 'note', label: 'Internal note', icon: StickyNote },
  { value: 'customer', label: 'Log customer message', icon: PhoneIncoming },
];

/** Status a record moves to after sending, unless the user picks another. */
export const defaultNextStatus = (mode, status) => {
  if (mode === 'reply') return ['new', 'open'].includes(status) ? 'pending' : status;
  if (mode === 'customer') return 'open';
  return status === 'new' ? 'open' : status;
};

/**
 * Reply / internal note / logged customer message, with "then set status".
 * onSend({ kind, body, status?, cc?, bcc? }) must return the dispatched thunk result
 * (payload.email = { to, cc, bcc, sent } for replies). `extra` renders next to the status picker.
 * copies: offer Cc / Bcc on emailed replies, pre-filled with `suggestedCc` (reply-all).
 */
export function MessageComposer({ record, statuses, sending, onSend, extra, copies = false, suggestedCc = [] }) {
  const [mode, setMode] = useState('reply');
  const [body, setBody] = useState('');
  const [nextStatus, setNextStatus] = useState(defaultNextStatus('reply', record.status));
  const suggestedKey = suggestedCc.join(',');
  const [cc, setCc] = useState(suggestedCc);
  const [bcc, setBcc] = useState([]);
  const [showCopies, setShowCopies] = useState(suggestedCc.length > 0);
  const canCopy = copies && mode === 'reply' && !!record.contact?.email;

  useEffect(() => setNextStatus(defaultNextStatus(mode, record.status)), [mode, record.status]);
  // a new email in the thread changes who reply-all should copy
  useEffect(() => {
    setCc(suggestedCc);
    if (suggestedCc.length) setShowCopies(true);
  }, [suggestedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async () => {
    if (!body.trim()) return;
    const result = await onSend({ kind: mode, body, ...(nextStatus !== record.status && { status: nextStatus }), ...(canCopy && cc.length && { cc }), ...(canCopy && bcc.length && { bcc }) });
    if (result.error) return;
    setBody('');
    setBcc([]);
    const email = result.payload.email;
    if (mode === 'reply') {
      const others = (email?.cc?.length || 0) + (email?.bcc?.length || 0);
      if (email?.sent) toast.success(`Reply emailed to ${email.to}${others ? ` and ${others} ${others === 1 ? 'other' : 'others'}` : ''}`);
      else if (email?.to) toast.warning('Reply saved, but the email could not be sent. Try again or contact the customer directly.');
      else toast.info('Reply saved. This customer has no email address, so contact them directly.');
    } else toast.success(mode === 'note' ? 'Note added' : 'Customer message logged');
  };

  const placeholder = {
    reply: `Write your reply to ${record.contact?.firstName || 'the customer'}…`,
    note: 'Share context with the team. Customers never see internal notes.',
    customer: 'Paste or summarise what the customer said by phone, WhatsApp or email…',
  }[mode];

  return (
    <div className={cn('border-t border-line', mode === 'note' ? 'bg-amber-50/60' : 'bg-surface-muted/60')}>
      <Tabs items={COMPOSER_MODES} value={mode} onChange={setMode} className="px-3" />
      <div className="space-y-3 p-4">
        {canCopy && showCopies && (
          <div className="space-y-2">
            <EmailListInput id="reply-cc" label="Cc" value={cc} onChange={setCc} exclude={[record.contact.email]} />
            <EmailListInput id="reply-bcc" label="Bcc" value={bcc} onChange={setBcc} exclude={[record.contact.email, ...cc]} placeholder="Hidden from the customer and Cc" />
          </div>
        )}
        <Textarea
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={placeholder}
          aria-label="Message"
          className={mode === 'note' ? 'border-amber-300 bg-white' : undefined}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-xs text-muted">
            {mode === 'reply' ? (
              record.contact?.email ? (
                <>
                  <Mail className="size-3.5 shrink-0" /> Emailed to {record.contact.email}
                  {canCopy && !showCopies && (
                    <button type="button" onClick={() => setShowCopies(true)} className="cursor-pointer font-medium text-brand-600 hover:underline">
                      Add Cc / Bcc
                    </button>
                  )}{' '}
                  · <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd>
                </>
              ) : (
                <>
                  <Info className="size-3.5 shrink-0" /> No email on file. The reply is saved to the history only.
                </>
              )
            ) : (
              <>
                <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> to send
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {extra}
            <span className="text-xs text-muted">then set status</span>
            <Select size="sm" className="w-48" aria-label="Status after sending" value={nextStatus} onChange={setNextStatus} options={statuses} />
            <Button variant={mode === 'note' ? 'primary' : 'accent'} icon={mode === 'note' ? StickyNote : Send} loading={sending} disabled={!body.trim()} onClick={send}>
              {mode === 'reply' ? (record.contact?.email ? 'Send reply' : 'Save reply') : mode === 'note' ? 'Add note' : 'Log message'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
