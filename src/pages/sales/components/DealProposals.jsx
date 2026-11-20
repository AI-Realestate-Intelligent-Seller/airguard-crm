import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CalendarClock, FileSignature, MoreHorizontal, Pencil, Plus, Send, Trash2, Undo2 } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, ConfirmDialog, Dropdown, DropdownItem, DropdownSeparator, IconButton, Skeleton } from '@/components/ui';
import { Attachments, OptionBadge } from '@/components/records';
import { ApiRequests } from '@/service/ApiRequests';
import { getErrorMessage } from '@/helpers/apiError';
import { formatDateTime, formatSlot, relativeTime } from '@/utils/format';
import ProposalDrawer from './ProposalDrawer';

const UNSENT = ['draft', 'scheduled', 'failed'];

/** A deal's proposals: sent, scheduled (with when), drafts. New / edit / send now / cancel / delete. */
export default function DealProposals({ deal, canEdit, onChanged }) {
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null); // null | 'new' | proposal
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    ApiRequests.getProposals(deal.id)
      .then(({ data }) => setList(data))
      .catch(() => setList([]));
  }, [deal.id]);

  useEffect(() => {
    load();
  }, [load]);

  const changed = () => {
    load();
    onChanged?.();
  };

  const act = async (fn, done) => {
    setBusy(true);
    try {
      const { data } = await fn();
      if (data?.status === 'failed') toast.error(`Proposal not sent: ${data.error}`);
      else if (done) toast.success(typeof done === 'function' ? done(data) : done);
      changed();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const next = list?.find((p) => p.status === 'scheduled');
  return (
    <Card className="animate-slide-up">
      <CardHeader
        icon={FileSignature}
        title="Proposals"
        description={next ? `Next: ${next.reference} goes out ${formatSlot(next.scheduledAt)}` : 'Email the customer a proposal with files, now or at a time you choose.'}
        action={
          canEdit && (
            <Button size="sm" variant="secondary" icon={Plus} onClick={() => setEditing('new')}>
              New proposal
            </Button>
          )
        }
      />
      <CardBody>
        {!list ? (
          <Skeleton className="h-16 rounded-xl" />
        ) : !list.length ? (
          <p className="text-[13px] text-muted">No proposals yet.</p>
        ) : (
          <ul className="divide-y divide-line" aria-label="Proposals">
            {list.map((p) => (
              <li key={p.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[13.5px] font-semibold text-ink">{p.subject}</span>
                      <OptionBadge list="proposalStatuses" value={p.status} size="sm" />
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-muted">
                      <span className="tabular">{p.reference}</span>
                      {p.status === 'sent' && ` · sent ${formatDateTime(p.sentAt)} to ${p.sentTo?.join(', ')}`}
                      {p.status === 'scheduled' && (
                        <span className="font-medium text-navy-700">
                          {' '}
                          · <CalendarClock className="inline size-3.5 align-[-2px]" /> goes out {formatSlot(p.scheduledAt)} ({relativeTime(p.scheduledAt)})
                        </span>
                      )}
                      {p.status === 'draft' && ` · draft, saved ${relativeTime(p.updatedAt)}`}
                      {p.sender && ` · from ${p.sender.firstName}`}
                    </p>
                    {p.status === 'failed' && <p className="mt-1 text-[12.5px] font-medium text-danger-700">Not sent: {p.error}</p>}
                    <Attachments attachments={(p.files || []).map((f) => ({ ...f, available: true }))} load={(f) => ApiRequests.getProposalFile(deal.id, f.id)} />
                  </div>
                  {canEdit && UNSENT.includes(p.status) && (
                    <Dropdown label={`${p.reference} actions`} trigger={<IconButton icon={MoreHorizontal} size="sm" label={`${p.reference} actions`} disabled={busy} />}>
                      <DropdownItem icon={Pencil} onSelect={() => setEditing(p)}>
                        Edit{p.status === 'scheduled' ? ' or reschedule' : ''}
                      </DropdownItem>
                      <DropdownItem icon={Send} onSelect={() => act(() => ApiRequests.sendProposal(deal.id, p.id), (d) => `Proposal sent to ${d.sentTo.join(', ')}`)}>
                        Send now
                      </DropdownItem>
                      {p.status === 'scheduled' && (
                        <DropdownItem icon={Undo2} onSelect={() => act(() => ApiRequests.cancelProposal(deal.id, p.id), 'Scheduled send cancelled; kept as a draft')}>
                          Cancel the scheduled send
                        </DropdownItem>
                      )}
                      <DropdownSeparator />
                      <DropdownItem icon={Trash2} danger onSelect={() => setDeleting(p)}>
                        Delete
                      </DropdownItem>
                    </Dropdown>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardBody>

      <ProposalDrawer open={!!editing} onClose={() => setEditing(null)} deal={deal} proposal={editing === 'new' ? null : editing} onSaved={changed} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting?.reference}?`}
        description={deleting?.status === 'scheduled' ? "It won't be sent. Its attachments are removed too." : 'The proposal and its attachments are removed.'}
        confirmLabel="Delete proposal"
        loading={busy}
        onConfirm={async () => {
          await act(() => ApiRequests.deleteProposal(deal.id, deleting.id), 'Proposal deleted');
          setDeleting(null);
        }}
      />
    </Card>
  );
}
