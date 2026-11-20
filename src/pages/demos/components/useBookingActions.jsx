import { useCallback, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Ban, CalendarClock, CheckCircle2, Eye, RotateCcw, Trash2, UserCheck, UserX } from 'lucide-react';
import { Checkbox, ConfirmDialog, DropdownItem, DropdownSeparator, Field, Textarea } from '@/components/ui';
import { memberEmails } from '@/components/records';
import { assignBookingAsyncThunk, deleteBookingAsyncThunk, transitionBookingAsyncThunk } from '@/redux/pagesSlices/bookingSlice';
import { can } from '@/hooks/usePermission';
import ScheduleDialog from './ScheduleDialog';

/** What the signed-in user may do with a booking right now. */
export const bookingAccess = (me, b) => {
  const update = can(me, 'demos:update');
  return {
    schedule: update && b.status !== 'completed',
    complete: update && ['scheduled', 'no_show'].includes(b.status),
    noShow: update && b.status === 'scheduled',
    cancel: update && ['requested', 'scheduled'].includes(b.status),
    reopen: update && ['cancelled', 'no_show'].includes(b.status),
    claim: update && !b.ownerId && ['requested', 'scheduled'].includes(b.status),
    assign: can(me, 'demos:assign'),
    edit: update,
    delete: can(me, 'demos:delete'),
  };
};

/**
 * Every per-booking action in one place (list menu + drawer).
 * Render `dialogs` once; `menuItems(booking)` gives the dropdown entries.
 */
export function useBookingActions({ onChanged, onDeleted, onView } = {}) {
  const dispatch = useDispatch();
  const me = useSelector((s) => s.auth.user);
  const loadings = useSelector((s) => s.bookings.loadings);
  const [state, setState] = useState({ action: null, booking: null });
  const [text, setText] = useState('');
  const [notify, setNotify] = useState(true);

  const open = useCallback((action, booking) => {
    setText('');
    setNotify(true);
    setState({ action, booking });
  }, []);
  const close = useCallback(() => setState((s) => ({ ...s, action: null })), []);

  const run = async (thunk, after) => {
    const result = await dispatch(thunk);
    if (!result.error) {
      close();
      after?.(result.payload);
      onChanged?.(result.payload);
    }
    return result;
  };

  const claim = (b) => run(assignBookingAsyncThunk({ id: b.id, ownerId: me.id }));

  const menuItems = (b, { includeView = true } = {}) => {
    const a = bookingAccess(me, b);
    const items = [];
    if (includeView && onView) items.push(<DropdownItem key="view" icon={Eye} onSelect={() => onView(b)}>Open details</DropdownItem>);
    if (a.schedule) items.push(<DropdownItem key="schedule" icon={CalendarClock} onSelect={() => open('schedule', b)}>{b.status === 'scheduled' ? 'Reschedule' : 'Schedule'}</DropdownItem>);
    if (a.claim && b.ownerId !== me?.id) items.push(<DropdownItem key="claim" icon={UserCheck} onSelect={() => claim(b)}>Take ownership</DropdownItem>);
    if (a.complete) items.push(<DropdownItem key="complete" icon={CheckCircle2} onSelect={() => open('complete', b)}>Mark completed</DropdownItem>);
    if (a.noShow) items.push(<DropdownItem key="noshow" icon={UserX} onSelect={() => open('no_show', b)}>Mark no-show</DropdownItem>);
    if (a.reopen) items.push(<DropdownItem key="reopen" icon={RotateCcw} onSelect={() => open('reopen', b)}>Reopen</DropdownItem>);
    if (a.cancel || a.delete) items.push(<DropdownSeparator key="sep" />);
    if (a.cancel) items.push(<DropdownItem key="cancel" icon={Ban} danger onSelect={() => open('cancel', b)}>Cancel demo</DropdownItem>);
    if (a.delete) items.push(<DropdownItem key="delete" icon={Trash2} danger onSelect={() => open('delete', b)}>Delete</DropdownItem>);
    return items;
  };

  const { action, booking: b } = state;
  const transition = (name, body) => run(transitionBookingAsyncThunk({ id: b.id, action: name, ...body }));

  const dialogs = b && (
    <>
      <ScheduleDialog booking={b} open={action === 'schedule'} onClose={close} onSaved={onChanged} />
      <ConfirmDialog
        open={action === 'complete'}
        onClose={close}
        tone="primary"
        title={`Mark ${b.reference} as completed?`}
        description="Note how it went so sales can follow up."
        confirmLabel="Mark completed"
        loading={loadings.transitionBooking}
        onConfirm={() => transition('complete', { outcome: text })}
      >
        <Field label="Outcome" optional>
          <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Interested in 2 units, send a quote by Friday" data-autofocus />
        </Field>
      </ConfirmDialog>
      <ConfirmDialog
        open={action === 'no_show'}
        onClose={close}
        tone="primary"
        title={`Mark ${b.reference} as a no-show?`}
        description="The customer didn't attend. You can reschedule it afterwards."
        confirmLabel="Mark no-show"
        loading={loadings.transitionBooking}
        onConfirm={() => transition('no_show', { notes: text })}
      >
        <Field label="Notes" optional>
          <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Called twice, no answer" />
        </Field>
      </ConfirmDialog>
      <ConfirmDialog
        open={action === 'cancel'}
        onClose={close}
        title={`Cancel ${b.reference}?`}
        description="The demo moves to Cancelled. You can reopen it later."
        confirmLabel="Cancel demo"
        loading={loadings.transitionBooking}
        onConfirm={() => transition('cancel', { reason: text, notifyCustomer: notify && memberEmails(b).length > 0 })}
      >
        <Field label="Reason" optional>
          <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Customer postponed to next quarter" />
        </Field>
        {memberEmails(b).length > 0 && (
          <Checkbox checked={notify} onChange={setNotify} label="Email all members" description={`Lets ${memberEmails(b).join(', ')} know, including the reason`} />
        )}
      </ConfirmDialog>
      <ConfirmDialog
        open={action === 'reopen'}
        onClose={close}
        tone="primary"
        title={`Reopen ${b.reference}?`}
        description="It goes back to Requested so it can be scheduled again."
        confirmLabel="Reopen"
        loading={loadings.transitionBooking}
        onConfirm={() => transition('reopen')}
      />
      <ConfirmDialog
        open={action === 'delete'}
        onClose={close}
        title={`Delete ${b.reference}?`}
        description="This permanently removes the booking. Its history stays in the activity log. Cancelling keeps a record instead."
        confirmLabel="Delete permanently"
        confirmText={b.reference}
        loading={loadings.deleteBooking}
        onConfirm={() => run(deleteBookingAsyncThunk(b.id), () => onDeleted?.(b))}
      />
    </>
  );

  return { open, close, claim, dialogs, menuItems, access: (booking) => bookingAccess(me, booking) };
}
