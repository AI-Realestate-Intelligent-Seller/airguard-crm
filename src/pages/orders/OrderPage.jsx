import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, ChevronDown, ExternalLink, Info, Link2, MapPin, MoreHorizontal, PackageCheck, Pencil, Plus, ScrollText, Trash2, Truck, Wallet } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, CopyButton, Dropdown, DropdownItem, DropdownLabel, DropdownSeparator, EmptyState, IconButton, PageHeader, Skeleton } from '@/components/ui';
import { BrandBadge, ContactCard, OptionBadge, RecordTimeline, StaffSelect, personName } from '@/components/records';
import {
  clearCurrentOrder,
  deleteOrderAsyncThunk,
  deleteShipmentAsyncThunk,
  getOrderActivityAsyncThunk,
  getOrderAsyncThunk,
  setOrderStatusAsyncThunk,
  updateOrderAsyncThunk,
  updateShipmentAsyncThunk,
} from '@/redux/pagesSlices/orderSlice';
import { usePermission } from '@/hooks/usePermission';
import { optionLabel, useOptions } from '@/hooks/useOptions';
import { formatDate, formatDateTime, relativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import { addressLine, money } from './orderUtils';
import OrderFormDrawer from './components/OrderFormDrawer';
import ShipmentDialog from './components/ShipmentDialog';
import PaymentDialog from './components/PaymentDialog';
import StatusDialog, { needsDialog } from './components/StatusDialog';

const STEPS = [
  { key: 'placed', label: 'Placed', at: (o) => o.placedAt },
  { key: 'confirmed', label: 'Confirmed', at: (o) => o.confirmedAt },
  { key: 'shipped', label: 'Shipped', at: (o) => o.shippedAt },
  { key: 'delivered', label: 'Delivered', at: (o) => o.deliveredAt },
];
const STEP_OF = { pending: 0, confirmed: 1, processing: 1, shipped: 2, delivered: 3, returned: 3 };

/** Placed → Confirmed → Shipped → Delivered, with dates; partly shipped shows as a half step. */
function Progress({ order }) {
  if (order.status === 'cancelled') {
    return (
      <div className="flex items-start gap-3 rounded-xl bg-mist-100 px-4 py-3 ring-1 ring-line">
        <Info className="mt-0.5 size-4 text-navy-500" />
        <p className="text-[13.5px] text-navy-800">
          Cancelled {formatDateTime(order.cancelledAt)}
          {order.cancelReason && <span className="block text-muted">{order.cancelReason}</span>}
        </p>
      </div>
    );
  }
  const current = STEP_OF[order.status] ?? 0;
  const partly = order.status === 'processing' && order.fulfilment?.shippedUnits > 0;
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Order progress">
      {STEPS.map((s, i) => {
        const done = i <= current;
        const half = partly && i === 2;
        return (
          <li key={s.key} className="min-w-0">
            <div className={cn('h-1.5 rounded-full', done ? 'bg-brand-500' : half ? 'bg-linear-to-r from-brand-500 to-mist-200' : 'bg-mist-200')} />
            <p className={cn('mt-2 flex items-center gap-1 text-[12.5px] font-medium', done ? 'text-ink' : 'text-subtle')}>
              {done && <Check className="size-3.5 text-brand-600" />}
              {half ? `Partly shipped · ${order.fulfilment.shippedUnits}/${order.fulfilment.totalUnits}` : s.label}
            </p>
            <p className="truncate text-[11.5px] text-muted">{done && s.at(order) ? formatDate(s.at(order)) : ' '}</p>
          </li>
        );
      })}
      {order.status === 'returned' && <li className="col-span-4 text-[12.5px] font-medium text-danger-700">Returned by the customer</li>}
    </ol>
  );
}

function ItemsCard({ order }) {
  const showDiscount = order.items.some((i) => i.discount > 0);
  return (
    <Card>
      <CardHeader icon={ScrollText} title="Items" description={`${order.fulfilment?.totalUnits ?? 0} units`} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-[13.5px]">
          <thead>
            <tr className="border-y border-line bg-surface-muted text-left text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase">
              <th className="px-5 py-2">Product</th>
              <th className="px-3 py-2 text-right">Qty</th>
              <th className="px-3 py-2 text-right">Unit price</th>
              {showDiscount && <th className="px-3 py-2 text-right">Discount</th>}
              <th className="px-5 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((i) => {
              const shipped = i.quantity - (i.unshipped ?? i.quantity);
              return (
                <tr key={i.id} className="border-b border-line last:border-0">
                  <td className="px-5 py-3">
                    <p className="font-medium text-ink">{i.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                      {i.brand && <BrandBadge value={i.brand} size="sm" />}
                      {i.sku && <span className="font-mono">{i.sku}</span>}
                      {shipped > 0 && <span className={shipped === i.quantity ? 'text-emerald-700' : 'text-amber-700'}>{shipped === i.quantity ? 'All shipped' : `${shipped} of ${i.quantity} shipped`}</span>}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-right tabular">{i.quantity}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap tabular">{money(i.unitPrice, order.currency)}</td>
                  {showDiscount && <td className="px-3 py-3 text-right whitespace-nowrap text-muted tabular">{i.discount ? `− ${money(i.discount, order.currency)}` : '—'}</td>}
                  <td className="px-5 py-3 text-right font-semibold whitespace-nowrap text-ink tabular">{money(i.lineTotal, order.currency)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <dl className="ml-auto max-w-xs space-y-1.5 border-t border-line px-5 py-4 text-[13.5px]">
        {[
          ['Subtotal', order.subtotal],
          order.discountTotal > 0 && ['Discount', -order.discountTotal],
          order.shippingFee > 0 && ['Shipping', order.shippingFee],
          order.taxTotal > 0 && ['Tax', order.taxTotal],
        ]
          .filter(Boolean)
          .map(([label, v]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="text-muted">{label}</dt>
              <dd className="tabular">{v < 0 ? `− ${money(-v, order.currency)}` : money(v, order.currency)}</dd>
            </div>
          ))}
        <div className="flex justify-between gap-4 border-t border-line pt-2">
          <dt className="font-semibold text-ink">Total</dt>
          <dd className="font-display text-[17px] font-semibold text-ink tabular">{money(order.total, order.currency)}</dd>
        </div>
      </dl>
    </Card>
  );
}

function ShipmentsCard({ order, canUpdate, onAdd, onEdit, onDelete }) {
  const dispatch = useDispatch();
  const statuses = useOptions('shipmentStatuses');
  const carriers = useOptions('shipmentCarriers');
  const itemName = (id) => order.items.find((i) => i.id === id)?.name || 'Removed item';
  const left = order.items.reduce((n, i) => n + (i.unshipped ?? 0), 0);
  const closed = ['cancelled', 'returned'].includes(order.status);
  return (
    <Card>
      <CardHeader
        icon={Truck}
        title="Shipments"
        description={order.shipments.length ? `${order.fulfilment.shippedUnits} of ${order.fulfilment.totalUnits} units on their way or delivered` : 'Tracking numbers and delivery status'}
        action={
          canUpdate &&
          !closed &&
          left > 0 && (
            <Button size="sm" variant="secondary" icon={Plus} onClick={onAdd}>
              Add shipment
            </Button>
          )
        }
      />
      {order.shipments.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {order.shipments.map((s) => {
            const carrier = s.carrier === 'other' && s.carrierName ? s.carrierName : optionLabel(carriers, s.carrier);
            return (
              <li key={s.id} className="space-y-2.5 px-5 py-4">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{carrier}</p>
                    {s.trackingNumber ? (
                      <p className="mt-0.5 flex items-center gap-1 text-[13px]">
                        <span className="font-mono text-navy-700">{s.trackingNumber}</span>
                        <CopyButton value={s.trackingNumber} label="Copy tracking number" size="xs" />
                        {s.trackingUrl && (
                          <a href={s.trackingUrl} target="_blank" rel="noreferrer" className="ml-1 inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
                            Track <ExternalLink className="size-3" />
                          </a>
                        )}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-xs text-subtle">No tracking number</p>
                    )}
                  </div>
                  {canUpdate ? (
                    <Dropdown
                      label="Shipment status"
                      width="w-52"
                      trigger={
                        <button type="button" className="inline-flex cursor-pointer items-center gap-1 rounded-full" aria-label={`Shipment status: ${optionLabel(statuses, s.status)}`}>
                          <OptionBadge list="shipmentStatuses" value={s.status} />
                          <ChevronDown className="size-3.5 text-subtle" />
                        </button>
                      }
                    >
                      <DropdownLabel>Move to</DropdownLabel>
                      {statuses
                        .filter((x) => x.value !== s.status)
                        .map((x) => (
                          <DropdownItem key={x.value} onSelect={() => dispatch(updateShipmentAsyncThunk({ id: order.id, shipmentId: s.id, status: x.value }))}>
                            {x.label}
                          </DropdownItem>
                        ))}
                      <DropdownSeparator />
                      <DropdownItem icon={Pencil} onSelect={() => onEdit(s)}>
                        Edit tracking & dates
                      </DropdownItem>
                      <DropdownItem icon={Trash2} danger onSelect={() => onDelete(s)}>
                        Remove shipment
                      </DropdownItem>
                    </Dropdown>
                  ) : (
                    <OptionBadge list="shipmentStatuses" value={s.status} />
                  )}
                </div>
                <p className="text-[13px] text-navy-700">{s.items.map((i) => `${itemName(i.orderItemId)} × ${i.quantity}`).join(' · ')}</p>
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                  {s.shippedAt && <span>Sent {formatDate(s.shippedAt)}</span>}
                  {s.estimatedDelivery && s.status !== 'delivered' && <span>Expected {formatDate(`${s.estimatedDelivery}T12:00:00`)}</span>}
                  {s.deliveredAt && <span className="text-emerald-700">Delivered {formatDate(s.deliveredAt)}</span>}
                  {!s.shippedAt && <span>Being prepared</span>}
                  {s.customerNotifiedAt && <span title={formatDateTime(s.customerNotifiedAt)}>Tracking emailed to the customer</span>}
                </p>
                {s.notes && <p className="text-xs text-muted italic">{s.notes}</p>}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="border-t border-line">
          <EmptyState
            icon={Truck}
            compact
            title={closed ? 'Nothing was shipped' : 'Not shipped yet'}
            description={closed ? undefined : 'Add a shipment when the parcel leaves, with the courier and tracking number.'}
            action={canUpdate && !closed && <Button size="sm" variant="accent" icon={Truck} onClick={onAdd}>Add shipment</Button>}
          />
        </div>
      )}
      {order.shipments.length > 0 && left > 0 && !closed && <p className="border-t border-line bg-amber-50/60 px-5 py-2.5 text-xs text-amber-900">{left} {left === 1 ? 'unit' : 'units'} still to ship</p>}
    </Card>
  );
}

const Row = ({ label, children }) => (
  <div className="flex items-start justify-between gap-3 text-[13px]">
    <dt className="shrink-0 text-muted">{label}</dt>
    <dd className="min-w-0 text-right font-medium text-ink">{children}</dd>
  </div>
);

export default function OrderPage() {
  const { orderId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { current: order, activity, loadings, errors } = useSelector((s) => s.orders);
  const statuses = useOptions('orderStatuses');
  const sources = useOptions('orderSources');
  const methods = useOptions('paymentMethods');
  const transitions = useSelector((s) => s.meta.options?.orderTransitions) || {};
  const canUpdate = usePermission('orders:update');
  const canDelete = usePermission('orders:delete');
  const [editing, setEditing] = useState(false);
  const [shipment, setShipment] = useState(null); // {} = new, object = edit
  const [paying, setPaying] = useState(false);
  const [statusDialog, setStatusDialog] = useState(null);
  const [removingShipment, setRemovingShipment] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    dispatch(getOrderAsyncThunk(orderId));
    return () => dispatch(clearCurrentOrder());
  }, [dispatch, orderId]);

  const updatedAt = order?.updatedAt;
  const shipmentsKey = order?.shipments?.map((s) => `${s.id}:${s.status}`).join();
  useEffect(() => {
    if (orderId) dispatch(getOrderActivityAsyncThunk(orderId));
  }, [dispatch, orderId, updatedAt, shipmentsKey]);

  const ready = order && order.id === orderId;
  if (!ready) {
    if (errors.getOrder) {
      return (
        <Card className="mt-6">
          <EmptyState icon={Info} title="Order not found" description="It may have been deleted." action={<Button variant="secondary" onClick={() => navigate('/orders')}>Back to orders</Button>} />
        </Card>
      );
    }
    return (
      <div className="space-y-4 pt-2">
        <Skeleton className="h-8 w-1/2" />
        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          <Skeleton className="h-[520px] w-full rounded-2xl" />
          <Skeleton className="h-[520px] w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  const changeStatus = (status) => (needsDialog(status) ? setStatusDialog(status) : dispatch(setOrderStatusAsyncThunk({ id: order.id, status, label: optionLabel(statuses, status).toLowerCase() })));
  const left = order.items.reduce((n, i) => n + (i.unshipped ?? 0), 0);
  const next =
    order.status === 'pending'
      ? { label: 'Confirm order', icon: Check, run: () => setStatusDialog('confirmed') }
      : ['confirmed', 'processing'].includes(order.status) && left > 0
        ? { label: 'Add shipment', icon: Truck, run: () => setShipment({}) }
        : order.status === 'shipped'
          ? { label: 'Mark delivered', icon: PackageCheck, run: () => changeStatus('delivered') }
          : null;
  const moves = (transitions[order.status] || []).filter((s) => s !== 'shipped' || left === 0);
  const from = order.inquiry ? { to: `/inquiries/${order.inquiry.inbox?.key}/${order.inquiry.id}`, label: order.inquiry.reference, title: order.inquiry.subject } : order.booking ? { to: `/demos?booking=${order.booking.id}`, label: order.booking.reference, title: 'Demo booking' } : null;

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Orders', to: '/orders' }, { label: order.reference }]}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="tabular">{order.reference}</span>
            <span className="font-normal text-navy-500">· {personName(order.contact)}</span>
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            <OptionBadge list="orderStatuses" value={order.status} />
            <OptionBadge list="paymentStatuses" value={order.paymentStatus} />
            <span>
              {money(order.total, order.currency)} · placed {relativeTime(order.placedAt)} · {optionLabel(sources, order.source).toLowerCase()}
              {order.externalRef && <span className="tabular"> #{order.externalRef}</span>}
            </span>
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Link to="/orders" className="hidden sm:block">
              <Button variant="secondary" icon={ArrowLeft}>
                Orders
              </Button>
            </Link>
            {canUpdate && next && (
              <Button variant="accent" icon={next.icon} onClick={next.run} loading={loadings.setOrderStatus && next.label === 'Mark delivered'}>
                {next.label}
              </Button>
            )}
            {(canUpdate || canDelete) && (
              <Dropdown label="Order actions" width="w-60" trigger={<IconButton icon={MoreHorizontal} label="Order actions" variant="secondary" />}>
                {/* flat list: the menu only closes items that are its direct children */}
                {[
                  canUpdate && (
                    <DropdownItem key="edit" icon={Pencil} onSelect={() => setEditing(true)}>
                      Edit items & delivery
                    </DropdownItem>
                  ),
                  canUpdate && (
                    <DropdownItem key="pay" icon={Wallet} onSelect={() => setPaying(true)}>
                      Record payment
                    </DropdownItem>
                  ),
                  canUpdate && moves.length > 0 && <DropdownLabel key="status">Change status</DropdownLabel>,
                  ...(canUpdate
                    ? moves.map((s) => (
                        <DropdownItem key={s} onSelect={() => changeStatus(s)} danger={s === 'cancelled' || s === 'returned'}>
                          Mark {optionLabel(statuses, s).toLowerCase()}
                        </DropdownItem>
                      ))
                    : []),
                  canDelete && canUpdate && <DropdownSeparator key="sep" />,
                  canDelete && (
                    <DropdownItem key="delete" icon={Trash2} danger onSelect={() => setDeleting(true)}>
                      Delete order
                    </DropdownItem>
                  ),
                ].filter(Boolean)}
              </Dropdown>
            )}
          </div>
        }
      />

      <div className="grid animate-slide-up items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          <Card className="p-5">
            <Progress order={order} />
          </Card>
          <ItemsCard order={order} />
          <ShipmentsCard order={order} canUpdate={canUpdate} onAdd={() => setShipment({})} onEdit={(s) => setShipment(s)} onDelete={(s) => setRemovingShipment(s)} />
          {(order.customerNote || order.notes) && (
            <Card>
              <CardBody className="space-y-3 py-4">
                {order.customerNote && (
                  <div>
                    <p className="text-xs font-medium text-muted">Note from the customer</p>
                    <p className="mt-1 text-[13.5px] whitespace-pre-line text-ink">{order.customerNote}</p>
                  </div>
                )}
                {order.notes && (
                  <div>
                    <p className="text-xs font-medium text-muted">Internal notes</p>
                    <p className="mt-1 text-[13.5px] whitespace-pre-line text-ink">{order.notes}</p>
                  </div>
                )}
              </CardBody>
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          <Card className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase">Payment</p>
              <OptionBadge list="paymentStatuses" value={order.paymentStatus} size="sm" />
            </div>
            <dl className="mt-3 space-y-2">
              <Row label="Total">{money(order.total, order.currency)}</Row>
              <Row label="Paid">{money(order.amountPaid, order.currency)}</Row>
              <Row label="Balance due">
                <span className={order.balanceDue > 0 && order.paymentStatus !== 'refunded' ? 'text-amber-700' : 'text-emerald-700'}>{money(order.balanceDue, order.currency)}</span>
              </Row>
              <Row label="Method">{order.paymentMethod ? optionLabel(methods, order.paymentMethod) : <span className="font-normal text-subtle">Not set</span>}</Row>
            </dl>
            {canUpdate && (
              <Button size="sm" variant="secondary" icon={Wallet} className="mt-3 w-full" onClick={() => setPaying(true)}>
                Record payment
              </Button>
            )}
          </Card>

          <ContactCard contact={order.contact} />

          <Card className="p-4">
            <p className="flex items-center gap-1.5 text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase">
              <MapPin className="size-3.5" /> Deliver to
            </p>
            {order.shippingAddress ? (
              <address className="mt-2 text-[13.5px] leading-relaxed text-ink not-italic">
                {order.shippingAddress.name && <span className="block font-medium">{order.shippingAddress.name}</span>}
                <span className="block">{addressLine(order.shippingAddress)}</span>
                {order.shippingAddress.phone && <span className="block text-muted">{order.shippingAddress.phone}</span>}
              </address>
            ) : (
              <p className="mt-2 text-[13px] text-subtle">No address yet{canUpdate && ' · add it under Edit'}</p>
            )}
          </Card>

          <Card className="space-y-3 p-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted">Owner</p>
              {canUpdate ? (
                <StaffSelect permission="orders:read" aria-label="Owner" value={order.ownerId} onChange={(ownerId) => dispatch(updateOrderAsyncThunk({ id: order.id, ownerId }))} />
              ) : (
                <p className="text-[13.5px] font-medium text-ink">{order.owner ? personName(order.owner) : <span className="text-subtle italic">Unassigned</span>}</p>
              )}
            </div>
            <dl className="space-y-2 border-t border-line pt-3">
              {from && (
                <Row label="From">
                  <Link to={from.to} className="inline-flex items-center gap-1 text-brand-600 hover:underline" title={from.title}>
                    <Link2 className="size-3.5" /> {from.label}
                  </Link>
                </Row>
              )}
              <Row label="Placed">{formatDateTime(order.placedAt)}</Row>
              {order.createdBy && <Row label="Recorded by">{personName(order.createdBy)}</Row>}
              {order.externalRef && (
                <Row label="Website order">
                  <Badge size="sm" tone="info">
                    #{order.externalRef}
                  </Badge>
                </Row>
              )}
            </dl>
          </Card>

          <Card className="p-4">
            <p className="mb-3 text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase">History</p>
            <RecordTimeline items={activity.slice(0, 10)} loading={loadings.getOrderActivity && !activity.length} />
          </Card>
        </aside>
      </div>

      <OrderFormDrawer open={editing} onClose={() => setEditing(false)} order={order} />
      <ShipmentDialog order={order} shipment={shipment?.id ? shipment : null} open={!!shipment} onClose={() => setShipment(null)} />
      <PaymentDialog order={order} open={paying} onClose={() => setPaying(false)} />
      <StatusDialog order={order} status={statusDialog} onClose={() => setStatusDialog(null)} />
      <ConfirmDialog
        open={!!removingShipment}
        onClose={() => setRemovingShipment(null)}
        title="Remove this shipment?"
        description="Its items count as not shipped again, and the order status is updated. Use this for a shipment added by mistake; mark it Delivery failed or Returned otherwise."
        confirmLabel="Remove shipment"
        loading={loadings.deleteShipment}
        onConfirm={async () => {
          const r = await dispatch(deleteShipmentAsyncThunk({ id: order.id, shipmentId: removingShipment.id }));
          if (!r.error) setRemovingShipment(null);
        }}
      />
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title={`Delete ${order.reference}?`}
        description="The order, its items and shipments are removed permanently. Cancelling keeps the record instead."
        confirmLabel="Delete permanently"
        confirmText={order.reference}
        loading={loadings.deleteOrder}
        onConfirm={async () => {
          const r = await dispatch(deleteOrderAsyncThunk(order.id));
          if (!r.error) navigate('/orders');
        }}
      />
    </div>
  );
}
