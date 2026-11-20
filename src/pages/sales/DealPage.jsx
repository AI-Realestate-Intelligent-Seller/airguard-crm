import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlarmClock,
  ArrowLeft,
  CalendarPlus,
  Check,
  CheckCircle2,
  Globe,
  History,
  Inbox,
  Link2,
  ListChecks,
  Megaphone,
  MoreHorizontal,
  MoreVertical,
  NotebookPen,
  Package,
  RotateCcw,
  Save,
  Search,
  ShoppingBag,
  ThumbsDown,
  Trash2,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { Button, Card, CardBody, CardHeader, ConfirmDialog, Dropdown, DropdownItem, DropdownLabel, DropdownSeparator, EmptyState, Field, IconButton, Input, PageHeader, Select, Skeleton, Textarea } from '@/components/ui';
import { ContactCard, MembersPicker, OptionBadge, PersonCell, RecordTimeline, StaffSelect, brandDot, customersFromRecord, membersPayload, validateMembers } from '@/components/records';
import {
  clearCurrentDeal,
  deleteDealAsyncThunk,
  getDealActivityAsyncThunk,
  getDealAsyncThunk,
  setDealStageAsyncThunk,
  updateDealAsyncThunk,
} from '@/redux/pagesSlices/dealSlice';
import { usePermission } from '@/hooks/usePermission';
import { useHotkey } from '@/hooks/useHotkey';
import { optionLabel, useOptions } from '@/hooks/useOptions';
import { FOLLOW_UP_PRESETS, FollowUpText } from '@/pages/inquiries/components/FollowUp';
import OrderFormDrawer from '@/pages/orders/components/OrderFormDrawer';
import NewBookingDrawer from '@/pages/demos/components/NewBookingDrawer';
import { num } from '@/pages/orders/orderUtils';
import { formatDate, formatDateTime, toLocalInput } from '@/utils/format';
import { cn } from '@/utils/cn';
import { OPEN_STAGES, linesFromDeal, linesPayload, linesValue, money, orderItemsFromDeal, toDateInput, validateLines } from './salesUtils';
import DealProducts from './components/DealProducts';
import LostDialog from './components/LostDialog';
import DealProposals from './components/DealProposals';

const formFrom = (deal) => ({
  customers: customersFromRecord(deal),
  title: deal?.title || '',
  brand: deal?.brand || '',
  lines: linesFromDeal(deal),
  value: deal?.items?.length ? '' : String(deal?.value ?? ''),
  expectedCloseDate: toDateInput(deal?.expectedCloseDate),
  source: deal?.source || 'manual',
  nextStep: deal?.nextStep || '',
  nextStepAt: toLocalInput(deal?.nextStepAt),
  notes: deal?.notes || '',
});

/** Only what changed, in API shape. */
const changesOf = (form, deal) => {
  const body = {};
  const base = formFrom(deal);
  ['title', 'brand', 'source', 'nextStep', 'notes'].forEach((k) => {
    if (form[k].trim?.() !== base[k].trim?.()) body[k] = typeof form[k] === 'string' ? form[k].trim() || null : form[k];
  });
  if (form.expectedCloseDate !== base.expectedCloseDate) body.expectedCloseDate = form.expectedCloseDate || null;
  if (form.nextStepAt !== base.nextStepAt) body.nextStepAt = form.nextStepAt ? new Date(form.nextStepAt).toISOString() : null;
  if (JSON.stringify(linesPayload(form.lines)) !== JSON.stringify(linesPayload(base.lines))) body.items = linesPayload(form.lines);
  if (!form.lines.length && !body.items && num(form.value) !== num(base.value)) body.value = num(form.value);
  if (body.items && !form.lines.length) body.value = num(form.value);
  const key = (m) => (m.kind === 'customer' ? m.contact.id : `new:${m.key}`);
  if (form.customers.map(key).join() !== base.customers.map(key).join()) body.customers = membersPayload(form.customers);
  return body;
};

/**
 * Where the deal is: dots joined by a line (done ✓ · current · still to come), ending in Won / Lost.
 * Read-only on purpose; the ⋮ menu beside it changes the stage.
 */
function StageProgress({ deal, stages }) {
  const current = deal.isOpen ? OPEN_STAGES.indexOf(deal.stage) : OPEN_STAGES.length; // closed: every step is behind it
  const won = deal.stage === 'won';
  const lost = deal.stage === 'lost';
  const steps = [
    ...OPEN_STAGES.map((value) => ({ value, label: (stages.find((x) => x.value === value) || { label: value }).label })),
    { value: 'closed', label: won ? 'Won' : lost ? 'Lost' : 'Won or lost' },
  ];
  return (
    <ol className="flex min-w-0 flex-1 items-start" aria-label="Deal progress">
      {steps.map((step, i) => {
        const isEnd = i === steps.length - 1;
        const done = i < current || (isEnd && won);
        const active = i === current && !isEnd;
        const state = active ? 'current' : isEnd && lost ? 'lost' : done ? 'done' : 'upcoming';
        return (
          <li key={step.value} className="relative flex min-w-0 flex-1 flex-col items-center" aria-current={active ? 'step' : undefined}>
            {/* line to the previous dot */}
            {i > 0 && (
              <span
                aria-hidden
                className={cn('absolute top-[11px] right-1/2 h-0.5 w-full -translate-y-1/2', i <= current || (isEnd && won) ? 'bg-navy-900' : lost && isEnd ? 'bg-navy-300' : 'bg-mist-300')}
              />
            )}
            <span
              className={cn(
                'relative z-10 flex size-[22px] items-center justify-center rounded-full transition-colors',
                state === 'done' && (isEnd ? 'bg-emerald-600 text-white' : 'bg-navy-900 text-white'),
                state === 'current' && 'bg-white ring-[5px] ring-brand-100',
                state === 'upcoming' && 'border-2 border-mist-400 bg-white',
                state === 'lost' && 'bg-navy-300 text-white'
              )}
            >
              {state === 'done' && <Check className="size-3" strokeWidth={3.5} />}
              {state === 'current' && <span className="size-[14px] rounded-full bg-brand-500" />}
              {state === 'lost' && <X className="size-3" strokeWidth={3.5} />}
            </span>
            <span
              className={cn(
                'mt-2 max-w-full truncate px-1 text-center text-[11.5px] sm:text-[12.5px]',
                active ? 'font-semibold text-brand-700' : done ? 'font-medium text-ink' : state === 'lost' ? 'font-medium text-navy-600' : 'text-subtle',
                !active && !isEnd && 'hidden sm:block'
              )}
            >
              {step.label}
            </span>
            <span className="sr-only">{state === 'done' ? ' (done)' : state === 'current' ? ' (current stage)' : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** ⋮ menu: move to another stage, win, lose, or reopen a closed deal. */
function StageMenu({ deal, stages, onMove }) {
  return (
    <Dropdown label="Change stage" width="w-60" trigger={<IconButton icon={MoreVertical} label="Change stage" variant="ghost" />}>
      {deal.isOpen ? (
        <>
          <DropdownLabel>Move to</DropdownLabel>
          {OPEN_STAGES.filter((v) => v !== deal.stage).map((value) => (
            <DropdownItem key={value} onSelect={() => onMove(value)}>
              {(stages.find((x) => x.value === value) || { label: value }).label}
            </DropdownItem>
          ))}
          <DropdownSeparator />
          <DropdownItem icon={CheckCircle2} onSelect={() => onMove('won')}>
            Mark won
          </DropdownItem>
          <DropdownItem icon={ThumbsDown} onSelect={() => onMove('lost')}>
            Mark lost…
          </DropdownItem>
        </>
      ) : (
        <>
          <DropdownLabel>Reopen at</DropdownLabel>
          {OPEN_STAGES.map((value) => (
            <DropdownItem key={value} icon={value === 'negotiation' ? RotateCcw : undefined} onSelect={() => onMove(value)}>
              {(stages.find((x) => x.value === value) || { label: value }).label}
            </DropdownItem>
          ))}
        </>
      )}
    </Dropdown>
  );
}

function LinkRow({ icon: Icon, label, to, children }) {
  return (
    <li className="flex items-start gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-navy-400" />
      <div className="min-w-0 text-[13px]">
        <p className="text-[11.5px] text-subtle">{label}</p>
        {to ? (
          <Link to={to} className="font-medium text-brand-700 hover:underline">
            {children}
          </Link>
        ) : (
          <p className="font-medium text-ink">{children}</p>
        )}
      </div>
    </li>
  );
}

export default function DealPage() {
  const { dealId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { current, activity, loadings, errors: apiErrors } = useSelector((s) => s.deals);
  const deal = current?.id === dealId ? current : null;
  const brands = useOptions('brands');
  const stages = useOptions('dealStages');
  const sources = useOptions('dealSources');
  const lostReasons = useOptions('dealLostReasons');
  const bookingStatuses = useOptions('bookingStatuses');
  const canEdit = usePermission('sales:update');
  const canAssign = usePermission('sales:assign');
  const canDelete = usePermission('sales:delete');
  const canOrder = usePermission('orders:create');
  const canBookDemo = usePermission('demos:create');

  const [form, setForm] = useState(() => formFrom(null));
  const [errors, setErrors] = useState({});
  const [dialog, setDialog] = useState(null); // 'lost' | 'delete' | 'order' | 'demo'

  useEffect(() => {
    dispatch(getDealAsyncThunk(dealId));
    dispatch(getDealActivityAsyncThunk(dealId));
    return () => dispatch(clearCurrentDeal());
  }, [dispatch, dealId]);

  useEffect(() => {
    setForm(formFrom(deal));
    setErrors({});
  }, [deal?.id, deal?.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const body = useMemo(() => (deal ? changesOf(form, deal) : {}), [form, deal]);
  const dirty = Object.keys(body).length > 0;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const refresh = () => dispatch(getDealActivityAsyncThunk(dealId));

  const save = async () => {
    const e = { ...validateLines(form.lines), ...validateMembers(form.customers) };
    if (!form.title.trim()) e.title = 'Give the deal a name';
    setErrors(e);
    if (Object.keys(e).length || !dirty) return;
    const r = await dispatch(updateDealAsyncThunk({ id: deal.id, ...body }));
    if (!r.error) refresh();
  };
  useHotkey('mod+s', () => canEdit && dirty && save(), { allowInInputs: true });

  const move = async (stage, extra = {}) => {
    if (stage === 'lost' && !extra.lostReason) return setDialog('lost');
    if (dirty) await save();
    const r = await dispatch(setDealStageAsyncThunk({ id: deal.id, stage, label: optionLabel(stages, stage), ...extra }));
    if (!r.error) {
      setDialog(null);
      refresh();
    }
    return r;
  };

  const assign = async (ownerId) => {
    const r = await dispatch(updateDealAsyncThunk({ id: deal.id, ownerId, silent: true }));
    if (!r.error) refresh();
  };

  const completeNextStep = async () => {
    const r = await dispatch(updateDealAsyncThunk({ id: deal.id, nextStep: null, nextStepAt: null }));
    if (!r.error) refresh();
  };

  if (!deal) {
    return apiErrors.getDeal && !loadings.getDeal ? (
      <EmptyState icon={Search} title="Deal not found" description="It may have been deleted, or it's assigned to someone else." action={<Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/sales')}>Back to the pipeline</Button>} />
    ) : (
      <div className="space-y-4">
        <Skeleton className="h-20 rounded-2xl" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Skeleton className="h-[520px] rounded-2xl" />
          <Skeleton className="h-[520px] rounded-2xl" />
        </div>
      </div>
    );
  }

  const readOnly = !canEdit;
  const value = form.lines.length ? linesValue(form.lines) : num(form.value);
  const brandName = optionLabel(brands, deal.brand);
  const orderDefaults = {
    contact: deal.contact,
    deal: { id: deal.id, reference: deal.reference },
    brand: deal.brand || '',
    items: orderItemsFromDeal(deal),
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Workspace' }, { label: 'Sales', to: '/sales' }, { label: deal.reference }]}
        title={
          <span className="flex flex-wrap items-center gap-2">
            {deal.title} <OptionBadge list="dealStages" value={deal.stage} />
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-1.5">
            <span className="tabular">{deal.reference}</span>
            {deal.brand && (
              <>
                · <span className={cn('size-1.5 rounded-full', brandDot(deal.brand))} aria-hidden /> {brandName}
              </>
            )}
            · {money(deal.value, deal.currency)}
            {deal.isOpen && ` · ${deal.probability}% likely`}
            {dirty && <span className="text-amber-700"> · unsaved changes</span>}
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate('/sales')}>
              Pipeline
            </Button>
            {canEdit && dirty && (
              <Button variant="secondary" icon={Save} loading={loadings.updateDeal} onClick={save}>
                Save changes
              </Button>
            )}
            {canEdit && deal.isOpen && (
              <>
                <Button variant="secondary" icon={ThumbsDown} onClick={() => setDialog('lost')}>
                  Lost
                </Button>
                <Button variant="accent" icon={CheckCircle2} loading={loadings.setDealStage} onClick={() => move('won')}>
                  Won
                </Button>
              </>
            )}
            {canEdit && !deal.isOpen && (
              <Button variant="secondary" icon={RotateCcw} onClick={() => move('negotiation')}>
                Reopen
              </Button>
            )}
            {canOrder && deal.stage === 'won' && !deal.order && (
              <Button variant="accent" icon={ShoppingBag} onClick={() => setDialog('order')}>
                Create order
              </Button>
            )}
            {(canDelete || (canOrder && deal.isOpen) || (canBookDemo && canEdit && deal.isOpen)) && (
              <Dropdown label="More actions" trigger={<IconButton icon={MoreHorizontal} label="More actions" variant="secondary" />}>
                {canBookDemo && canEdit && deal.isOpen && (
                  <DropdownItem icon={CalendarPlus} onSelect={() => setDialog('demo')} description="Moves the deal to Demo scheduled">
                    Book a demo
                  </DropdownItem>
                )}
                {canOrder && deal.isOpen && (
                  <DropdownItem icon={ShoppingBag} onSelect={() => setDialog('order')} description="The customer is buying: records the sale and wins the deal">
                    Create order
                  </DropdownItem>
                )}
                {canDelete && (
                  <>
                    <DropdownSeparator />
                    <DropdownItem icon={Trash2} danger onSelect={() => setDialog('delete')}>
                      Delete deal
                    </DropdownItem>
                  </>
                )}
              </Dropdown>
            )}
          </div>
        }
      />

      <Card className="mb-6 animate-slide-up p-4">
        <div className="flex items-start gap-3">
          <StageProgress deal={deal} stages={stages} />
          {canEdit && <StageMenu deal={deal} stages={stages} onMove={move} />}
        </div>
        {!deal.isOpen && (
          <p className={cn('mt-3 flex flex-wrap items-center gap-2 text-[13px]', deal.stage === 'won' ? 'text-emerald-800' : 'text-navy-700')}>
            {deal.stage === 'won' ? <CheckCircle2 className="size-4" /> : <ThumbsDown className="size-4" />}
            {deal.stage === 'won'
              ? `Won ${formatDate(deal.closedAt)}${deal.wonOnline ? ' · bought on the website' : ''}`
              : `Lost ${formatDate(deal.closedAt)} · ${optionLabel(lostReasons, deal.lostReason)}${deal.lostNote ? `: ${deal.lostNote}` : ''}`}
          </p>
        )}
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <fieldset disabled={readOnly} className="min-w-0 space-y-6">
          {deal.isOpen && (
            <Card className="animate-slide-up">
              <CardHeader
                icon={AlarmClock}
                title="Next step"
                description="What happens next and when. Overdue steps show in red on the board."
                action={
                  deal.nextStep &&
                  canEdit &&
                  !dirty && (
                    <Button size="sm" variant="secondary" icon={Check} onClick={completeNextStep}>
                      Done
                    </Button>
                  )
                }
              />
              <CardBody className="space-y-3">
                {deal.nextStepAt && !dirty && <FollowUpText value={deal.nextStepAt} className="text-[13px]" />}
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
                  <Input value={form.nextStep} onChange={(e) => set({ nextStep: e.target.value })} maxLength={200} placeholder="e.g. Send the proposal" aria-label="Next step" />
                  <Input type="datetime-local" value={form.nextStepAt} onChange={(e) => set({ nextStepAt: e.target.value })} aria-label="Next step due" />
                </div>
                {!readOnly && (
                  <div className="flex flex-wrap gap-1.5">
                    {FOLLOW_UP_PRESETS.map((p) => (
                      <button key={p.value} type="button" onClick={() => set({ nextStepAt: toLocalInput(p.date()) })} className="cursor-pointer rounded-full bg-mist-100 px-2.5 py-1 text-[12px] font-medium text-navy-700 ring-1 ring-line hover:bg-mist-200">
                        {p.label}
                      </button>
                    ))}
                  </div>
                )}
              </CardBody>
            </Card>
          )}

          <DealProposals
            deal={deal}
            canEdit={canEdit}
            onChanged={() => {
              dispatch(getDealAsyncThunk(deal.id));
              refresh();
            }}
          />

          <Card className="animate-slide-up">
            <CardHeader icon={Users} title="Customers" description="Everyone this deal is with. The main contact is used for orders and emails." />
            <CardBody>
              <MembersPicker customersOnly label="On this deal" value={form.customers} onChange={(customers) => set({ customers })} errors={errors} disabled={readOnly} required={false} hint="Use Make main to change who orders and emails go to." />
            </CardBody>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader icon={Package} title="Products" description={deal.isOpen ? 'What the customer is considering. The deal value adds itself up.' : 'What the customer bought or was offered.'} />
            <CardBody className="space-y-3">
              <DealProducts value={form.lines} onChange={(lines) => set({ lines })} brand={form.brand} currency={deal.currency} errors={errors} disabled={readOnly} />
              {!form.lines.length && (
                <Field label={`Estimated value (${deal.currency})`} className="max-w-xs">
                  <Input type="number" min="0" step="any" inputMode="decimal" value={form.value} onChange={(e) => set({ value: e.target.value })} placeholder="0" className="tabular" />
                </Field>
              )}
            </CardBody>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader icon={ListChecks} title="Details" />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <Field label="Deal name" required error={errors.title} className="sm:col-span-2">
                <Input value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={200} error={errors.title} />
              </Field>
              <Field label="Brand">
                <Select value={form.brand} onChange={(v) => set({ brand: v })} options={[{ value: '', label: 'Not set yet' }, ...brands.map((b) => ({ ...b, dot: brandDot(b.value) }))]} aria-label="Brand" disabled={readOnly} />
              </Field>
              <Field label="Expected close" optional>
                <Input type="date" value={form.expectedCloseDate} onChange={(e) => set({ expectedCloseDate: e.target.value })} />
              </Field>
              <Field label="Came in via">
                <Select value={form.source} onChange={(v) => set({ source: v })} options={sources} aria-label="Source" disabled={readOnly} />
              </Field>
              <Field label="Value" hint={form.lines.length ? 'From the products' : 'Estimated'}>
                <p className="flex h-10 items-center font-display text-[16px] font-semibold text-ink tabular">{money(value, deal.currency)}</p>
              </Field>
              <Field label="Notes" optional className="sm:col-span-2">
                <Textarea rows={4} value={form.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={10000} placeholder="Budget, decision makers, competitors, anything the team should know" />
              </Field>
            </CardBody>
          </Card>
        </fieldset>

        <aside className="space-y-5 lg:sticky lg:top-20">
          <Card className="animate-slide-up">
            <CardHeader icon={UserRound} title="Owner" />
            <CardBody>
              {canAssign ? (
                <StaffSelect permission="sales:update" value={deal.ownerId} onChange={assign} aria-label="Owner" />
              ) : (
                <PersonCell person={deal.owner} empty="Unassigned" />
              )}
              {deal.assignedAt && <p className="mt-2 text-xs text-muted">Since {formatDateTime(deal.assignedAt)}</p>}
            </CardBody>
          </Card>

          <ContactCard contact={deal.contact} />

          <Card className="animate-slide-up">
            <CardHeader icon={Link2} title="Linked records" />
            <CardBody>
              <ul className="space-y-3">
                {deal.inquiry && (
                  <LinkRow icon={Inbox} label="Inquiry" to={deal.inquiry.inbox ? `/inquiries/${deal.inquiry.inbox.key}/${deal.inquiry.id}` : null}>
                    {deal.inquiry.reference} · {deal.inquiry.subject}
                  </LinkRow>
                )}
                {deal.booking && (
                  <LinkRow icon={CalendarPlus} label="Demo" to={`/demos?booking=${deal.booking.id}`}>
                    {deal.booking.reference} · {optionLabel(bookingStatuses, deal.booking.status)}
                    {deal.booking.scheduledAt && ` · ${formatDateTime(deal.booking.scheduledAt)}`}
                  </LinkRow>
                )}
                {deal.order && (
                  <LinkRow icon={ShoppingBag} label="Order" to={`/orders/${deal.order.id}`}>
                    {deal.order.reference} · {money(deal.order.total, deal.order.currency)}
                  </LinkRow>
                )}
                {deal.lead && (
                  <LinkRow icon={Megaphone} label="Marketing lead" to={`/leads?lead=${deal.lead.id}`}>
                    {deal.lead.reference}
                  </LinkRow>
                )}
                <LinkRow icon={deal.source === 'website' ? Globe : NotebookPen} label="Came in via">
                  {optionLabel(sources, deal.source)} · {formatDate(deal.createdAt)}
                  {deal.createdBy ? ` by ${deal.createdBy.firstName}` : ''}
                </LinkRow>
              </ul>
            </CardBody>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader icon={History} title="History" />
            <CardBody>
              <RecordTimeline items={activity} loading={loadings.getDealActivity && !activity.length} />
            </CardBody>
          </Card>
        </aside>
      </div>

      <LostDialog open={dialog === 'lost'} deal={deal} onClose={() => setDialog(null)} onConfirm={(extra) => move('lost', extra)} loading={loadings.setDealStage} />
      {canOrder && (
        <OrderFormDrawer
          open={dialog === 'order'}
          onClose={() => setDialog(null)}
          defaults={orderDefaults}
          onSaved={() => {
            dispatch(getDealAsyncThunk(deal.id));
            refresh();
          }}
        />
      )}
      {canBookDemo && (
        <NewBookingDrawer
          open={dialog === 'demo'}
          onClose={() => setDialog(null)}
          defaults={{ contacts: deal.contacts?.length ? deal.contacts : [deal.contact], brand: deal.brand, productName: deal.items?.[0]?.name || '' }}
          onCreated={async (booking) => {
            const r = await dispatch(updateDealAsyncThunk({ id: deal.id, bookingId: booking.id, silent: true }));
            if (!r.error) refresh();
          }}
        />
      )}
      <ConfirmDialog
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        title={`Delete ${deal.reference}?`}
        description="The deal and its history are removed. Linked inquiries, demos and orders stay. Marking it lost keeps the record instead."
        confirmLabel="Delete deal"
        loading={loadings.deleteDeal}
        onConfirm={async () => {
          const r = await dispatch(deleteDealAsyncThunk(deal.id));
          if (!r.error) navigate('/sales', { replace: true });
        }}
      />
    </div>
  );
}
