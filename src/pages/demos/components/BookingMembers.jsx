import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Mail, Phone, Users } from 'lucide-react';
import { Avatar, Badge, Button, Checkbox, Modal, ModalBody, ModalFooter } from '@/components/ui';
import { MembersPicker, membersFromBooking, membersPayload, personName, validateMembers } from '@/components/records';
import { updateBookingMembersAsyncThunk } from '@/redux/pagesSlices/bookingSlice';

function EditMembersDialog({ booking, open, onClose }) {
  const dispatch = useDispatch();
  const saving = useSelector((s) => s.bookings.loadings.updateBookingMembers);
  const [members, setMembers] = useState([]);
  const [errors, setErrors] = useState({});
  const [notify, setNotify] = useState(true);

  useEffect(() => {
    if (open) {
      setMembers(membersFromBooking(booking));
      setErrors({});
      setNotify(true);
    }
  }, [open, booking]);

  const save = async () => {
    const errs = validateMembers(members);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const r = await dispatch(updateBookingMembersAsyncThunk({ id: booking.id, members: membersPayload(members), notify }));
    if (!r.error) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      icon={Users}
      title={`Members of ${booking.reference}`}
      description="Customers and AirGuard team members in this demo, including colleagues invited by email. Everyone gets the meeting emails."
    >
      <ModalBody className="space-y-4">
        <MembersPicker value={members} onChange={setMembers} errors={errors} />
        {booking.status === 'scheduled' && (
          <Checkbox checked={notify} onChange={setNotify} label="Email the invitation to people you add" description="People already in the demo aren't emailed again" />
        )}
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="accent" icon={Users} loading={saving} onClick={save}>
          Save members
        </Button>
      </ModalFooter>
    </Modal>
  );
}

/** Drawer side panel: everyone in the meeting, editable by people who can edit the demo. */
export default function BookingMembers({ booking, canEdit }) {
  const [editing, setEditing] = useState(false);
  const members = booking.members || [];
  const mainId = booking.contactId;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted">Members · {members.length}</p>
        {canEdit && (
          <button type="button" onClick={() => setEditing(true)} className="cursor-pointer text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline">
            Edit members
          </button>
        )}
      </div>
      <ul className="divide-y divide-line rounded-xl bg-surface ring-1 ring-line">
        {members.map((m) => {
          const guest = m.kind === 'guest';
          const person = m.contact || m.user || { ...m.guest, firstName: m.guest?.firstName || m.guest?.email };
          const staff = m.kind === 'staff' || guest;
          return (
            <li key={m.id} className="flex items-start gap-2.5 px-3 py-2.5">
              <Avatar user={person} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-[13px] font-medium text-ink">
                  {personName(person)}
                  {!staff && m.contact.id === mainId && <span className="text-[11px] font-normal text-muted">· main</span>}
                </p>
                {!staff && m.contact.organization?.name && <p className="truncate text-xs text-muted">{m.contact.organization.name}</p>}
                {staff && person.jobTitle && <p className="truncate text-xs text-muted">{person.jobTitle}</p>}
                {guest && <p className="truncate text-xs text-muted">Invited by email · no CRM account</p>}
                {person.email ? (
                  <a href={`mailto:${person.email}`} className="flex items-center gap-1 truncate text-xs text-navy-600 hover:text-ink">
                    <Mail className="size-3 shrink-0" /> {person.email}
                  </a>
                ) : (
                  <p className="flex items-center gap-1 text-xs text-amber-700">
                    {person.phone ? (
                      <>
                        <Phone className="size-3" /> {person.phone} · no email
                      </>
                    ) : (
                      'No email: won’t get meeting emails'
                    )}
                  </p>
                )}
              </div>
              <Badge size="sm" tone={staff ? 'navy' : 'accent'}>
                {staff ? 'Team' : 'Customer'}
              </Badge>
            </li>
          );
        })}
      </ul>
      <EditMembersDialog booking={booking} open={editing} onClose={() => setEditing(false)} />
    </div>
  );
}
