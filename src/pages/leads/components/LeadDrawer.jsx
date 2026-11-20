import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Ban, MessageCircle, Save, Send, ThumbsUp, Trash2, TrendingUp, UserPlus } from 'lucide-react';
import { Button, ConfirmDialog, Drawer, Field, Input, Select, Skeleton, Textarea } from '@/components/ui';
import { ContactCard, MembersPicker, OptionBadge, RecordTimeline, StaffSelect, brandDot, customersFromRecord, membersPayload, validateMembers } from '@/components/records';
import {
  clearCurrentLead,
  convertLeadAsyncThunk,
  createLeadAsyncThunk,
  deleteLeadAsyncThunk,
  getLeadActivityAsyncThunk,
  getLeadAsyncThunk,
  updateLeadAsyncThunk,
} from '@/redux/pagesSlices/leadSlice';
import { usePermission } from '@/hooks/usePermission';
import { useOptions } from '@/hooks/useOptions';
import { formatDateTime } from '@/utils/format';
import ConvertLeadDialog from './ConvertLeadDialog';

const detailsFrom = (lead, me) => ({
  brand: lead?.brand || '',
  interest: lead?.interest || '',
  source: lead?.source || 'manual',
  ownerId: lead ? lead.ownerId : (me?.id ?? null),
  notes: lead?.notes || '',
});

/**
 * Add a lead (leadId 'new') or work one: details, status, Send to sales, history.
 */
export default function LeadDrawer({ leadId, onClose, onChanged }) {
  const dispatch = useDispatch();
  const me = useSelector((s) => s.auth.user);
  const { current, activity, loadings } = useSelector((s) => s.leads);
  const isNew = leadId === 'new';
  const lead = !isNew && current?.id === leadId ? current : null;
  const brands = useOptions('brands');
  const sources = useOptions('leadSources');
  const canCreate = usePermission('leads:create');
  const canEdit = usePermission(isNew ? 'leads:create' : 'leads:update');
  const canDelete = usePermission('leads:delete');
  const canSeeDeals = usePermission('sales:read');

  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState(() => detailsFrom(null, me));
  const [errors, setErrors] = useState({});
  const [disqualifying, setDisqualifying] = useState(false);
  const [reason, setReason] = useState('');
  const [dialog, setDialog] = useState(null); // 'convert' | 'delete'

  useEffect(() => {
    if (!leadId || isNew) return undefined;
    dispatch(getLeadAsyncThunk(leadId));
    dispatch(getLeadActivityAsyncThunk(leadId));
    return () => dispatch(clearCurrentLead());
  }, [dispatch, leadId, isNew]);

  useEffect(() => {
    if (!leadId) return;
    setForm(detailsFrom(lead, me));
    setCustomers(customersFromRecord(lead));
    setErrors({});
    setDisqualifying(false);
    setReason('');
  }, [leadId, lead?.id, lead?.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const changes = useMemo(() => {
    if (!lead) return {};
    const base = detailsFrom(lead, me);
    const out = Object.fromEntries(Object.entries(form).filter(([k, v]) => (v ?? '') !== (base[k] ?? '')).map(([k, v]) => [k, v === '' ? null : v]));
    const key = (m) => (m.kind === 'customer' ? m.contact.id : `new:${m.key}`);
    if (customers.map(key).join() !== customersFromRecord(lead).map(key).join()) out.customers = membersPayload(customers);
    return out;
  }, [form, customers, lead, me]);
  const dirty = Object.keys(changes).length > 0;
  const open = !!leadId;
  const closedLead = lead && ['converted', 'disqualified'].includes(lead.status);
  const refresh = (id) => {
    dispatch(getLeadActivityAsyncThunk(id));
    onChanged?.();
  };

  const create = async () => {
    const errs = validateMembers(customers);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const r = await dispatch(createLeadAsyncThunk({ customers: membersPayload(customers), ...form, brand: form.brand || null, interest: form.interest || null, notes: form.notes || null }));
    if (!r.error) {
      onChanged?.(r.payload);
    }
  };

  const save = async () => {
    const errs = validateMembers(customers);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const r = await dispatch(updateLeadAsyncThunk({ id: lead.id, ...changes }));
    if (!r.error) refresh(lead.id);
  };

  const setStatus = async (status, extra = {}) => {
    const r = await dispatch(updateLeadAsyncThunk({ id: lead.id, status, ...(dirty && changes), ...extra, silent: true }));
    if (!r.error) {
      setDisqualifying(false);
      refresh(lead.id);
    }
  };

  const convert = async (body) => {
    if (dirty) await dispatch(updateLeadAsyncThunk({ id: lead.id, ...changes, silent: true }));
    const r = await dispatch(convertLeadAsyncThunk({ id: lead.id, ...body }));
    if (!r.error) {
      setDialog(null);
      refresh(lead.id);
    }
  };

  const footer = isNew ? (
    <>
      <Button variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      <Button variant="accent" icon={UserPlus} loading={loadings.createLead} onClick={create} disabled={!canCreate}>
        Add lead
      </Button>
    </>
  ) : (
    lead && (
      <>
        {canDelete && (
          <Button variant="danger-ghost" icon={Trash2} onClick={() => setDialog('delete')} className="mr-auto">
            Delete
          </Button>
        )}
        {canEdit && dirty && (
          <Button variant="secondary" icon={Save} loading={loadings.updateLead} onClick={save}>
            Save changes
          </Button>
        )}
        {canEdit && lead.status === 'qualified' && (
          <Button variant="accent" icon={Send} onClick={() => setDialog('convert')}>
            Send to sales
          </Button>
        )}
      </>
    )
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-xl"
      title={isNew ? 'New lead' : lead ? lead.reference : 'Lead'}
      description={isNew ? "Someone interested who isn't ready for sales yet. Send them to sales once they're qualified." : lead ? `Added ${formatDateTime(lead.createdAt)}${lead.createdBy ? ` by ${lead.createdBy.firstName}` : ''}` : ''}
      footer={footer}
    >
      {!isNew && !lead ? (
        <div className="space-y-3">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : (
        <div className="space-y-6">
          {isNew ? (
            <MembersPicker customersOnly label="People" value={customers} onChange={setCustomers} errors={errors} hint="Add everyone asking together. The main contact is who sales calls first." />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <OptionBadge list="leadStatuses" value={lead.status} />
                {lead.lastContactedAt && <span className="text-xs text-muted">Last contacted {formatDateTime(lead.lastContactedAt)}</span>}
              </div>
              {lead.deal && (
                <p className="flex flex-wrap items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-[13px] text-emerald-900 ring-1 ring-emerald-200">
                  <TrendingUp className="size-4" /> With sales as
                  {canSeeDeals ? (
                    <Link to={`/sales/${lead.deal.id}`} className="font-semibold hover:underline">
                      {lead.deal.reference} · {lead.deal.title}
                    </Link>
                  ) : (
                    <span className="font-semibold">{lead.deal.reference}</span>
                  )}
                </p>
              )}
              {lead.status === 'disqualified' && lead.disqualifiedReason && <p className="text-[13px] text-muted">Disqualified: {lead.disqualifiedReason}</p>}
              <ContactCard contact={lead.contact} />
              <MembersPicker customersOnly label="People on this lead" value={customers} onChange={setCustomers} errors={errors} disabled={!canEdit || closedLead} required={false} hint="Everyone here goes to the deal when you send it to sales." />
              {canEdit && !closedLead && (
                <div className="flex flex-wrap gap-2">
                  {lead.status === 'new' && (
                    <Button size="sm" variant="secondary" icon={MessageCircle} onClick={() => setStatus('contacted')}>
                      Mark contacted
                    </Button>
                  )}
                  {lead.status !== 'qualified' && (
                    <Button size="sm" variant="secondary" icon={ThumbsUp} onClick={() => setStatus('qualified')}>
                      Qualified
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" icon={Ban} onClick={() => setDisqualifying((v) => !v)}>
                    Disqualify
                  </Button>
                </div>
              )}
              {canEdit && lead.status === 'disqualified' && (
                <Button size="sm" variant="secondary" onClick={() => setStatus('new')}>
                  Reopen lead
                </Button>
              )}
              {disqualifying && (
                <div className="flex flex-col gap-2 rounded-xl p-3 ring-1 ring-line sm:flex-row">
                  <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Why? e.g. Not a dental practice" aria-label="Disqualify reason" />
                  <Button size="sm" variant="danger" onClick={() => setStatus('disqualified', { disqualifiedReason: reason.trim() || null })}>
                    Disqualify
                  </Button>
                </div>
              )}
            </>
          )}

          <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2">
            <Field label="Brand of interest" optional>
              <Select value={form.brand} onChange={(v) => set({ brand: v })} options={[{ value: '', label: 'Not sure yet' }, ...brands.map((b) => ({ ...b, dot: brandDot(b.value) }))]} aria-label="Brand of interest" disabled={!canEdit} />
            </Field>
            <Field label="Source">
              <Select value={form.source} onChange={(v) => set({ source: v })} options={sources} aria-label="Lead source" disabled={!canEdit} />
            </Field>
            <Field label="Interested in" optional className="sm:col-span-2">
              <Input value={form.interest} onChange={(e) => set({ interest: e.target.value })} maxLength={200} placeholder="e.g. AirGuard XP for 3 operatories" />
            </Field>
            <Field label="Owner" hint="Who in marketing follows up" className="sm:col-span-2">
              <StaffSelect permission="leads:update" value={form.ownerId} onChange={(v) => set({ ownerId: v })} aria-label="Lead owner" disabled={!canEdit} />
            </Field>
            <Field label="Notes" optional className="sm:col-span-2">
              <Textarea rows={4} value={form.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={10000} placeholder="Where you met them, what they asked, when to follow up" />
            </Field>
          </fieldset>

          {!isNew && (
            <section>
              <p className="mb-3 text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase">History</p>
              <RecordTimeline items={activity} loading={loadings.getLeadActivity && !activity.length} />
            </section>
          )}
        </div>
      )}

      <ConvertLeadDialog open={dialog === 'convert'} lead={lead} onClose={() => setDialog(null)} onConfirm={convert} loading={loadings.convertLead} />
      <ConfirmDialog
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        title={`Delete ${lead?.reference}?`}
        description="The lead and its history are removed. A deal it was sent to stays in the pipeline."
        confirmLabel="Delete lead"
        loading={loadings.deleteLead}
        onConfirm={async () => {
          const r = await dispatch(deleteLeadAsyncThunk(lead.id));
          if (!r.error) {
            setDialog(null);
            onClose();
            onChanged?.();
          }
        }}
      />
    </Drawer>
  );
}
