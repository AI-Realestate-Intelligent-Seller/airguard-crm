import { useState } from 'react';
import { CheckCircle2, GripVertical, MoreHorizontal, ThumbsDown, TrendingUp } from 'lucide-react';
import { Avatar, Dropdown, DropdownItem, DropdownLabel, DropdownSeparator, IconButton, Tooltip } from '@/components/ui';
import { brandDot, personName } from '@/components/records';
import { FollowUpText } from '@/pages/inquiries/components/FollowUp';
import { cn } from '@/utils/cn';
import { OPEN_STAGES, shortMoney } from '../salesUtils';

/** One deal on the board. */
function DealCard({ deal, stages, onOpen, onMove, onDragStart, onDragEnd, dragging, canMove }) {
  const org = deal.contact?.organization?.name;
  return (
    <li
      draggable={canMove}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', deal.id);
        onDragStart(deal);
      }}
      onDragEnd={onDragEnd}
      className={cn(
        'group relative rounded-xl bg-surface p-3 shadow-card ring-1 ring-line transition-all hover:ring-navy-200',
        canMove && 'cursor-grab active:cursor-grabbing',
        dragging && 'scale-[0.98] opacity-40'
      )}
    >
      <button type="button" onClick={() => onOpen(deal)} className="block w-full cursor-pointer text-left">
        <p className="flex items-start gap-1.5 pr-6">
          {deal.brand && <span className={cn('mt-1.5 size-1.5 shrink-0 rounded-full', brandDot(deal.brand))} aria-hidden />}
          <span className="line-clamp-2 text-[13.5px] font-semibold text-ink">{deal.title}</span>
        </p>
        <p className="mt-0.5 truncate text-[12.5px] text-muted">
          {[personName(deal.contact), org].filter(Boolean).join(' · ')}
          {deal.contacts?.length > 1 && <span className="font-medium text-navy-600"> +{deal.contacts.length - 1}</span>}
        </p>
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="font-display text-[14px] font-semibold text-ink tabular">{shortMoney(deal.value, deal.currency)}</span>
          {deal.owner ? (
            <Tooltip content={personName(deal.owner)}>
              <span>
                <Avatar user={deal.owner} size="xs" />
              </span>
            </Tooltip>
          ) : (
            <span className="rounded-full bg-amber-100 px-1.5 py-px text-[10.5px] font-medium text-amber-900">Unassigned</span>
          )}
        </div>
        {(deal.nextStep || deal.nextStepAt) && (
          <div className={cn('mt-2 border-t border-line pt-2 text-[12px]', deal.overdue ? 'text-danger-700' : 'text-navy-600')}>
            {deal.nextStep && <p className="truncate">{deal.nextStep}</p>}
            {deal.nextStepAt && <FollowUpText value={deal.nextStepAt} className="text-[11.5px]" />}
          </div>
        )}
      </button>
      {canMove && (
        <span className="absolute top-2 right-2 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
          <Dropdown label={`Move ${deal.reference}`} trigger={<IconButton icon={MoreHorizontal} size="xs" label={`Move ${deal.reference}`} />}>
            <DropdownLabel>Move to</DropdownLabel>
            {stages
              .filter((s) => OPEN_STAGES.includes(s.value) && s.value !== deal.stage)
              .map((s) => (
                <DropdownItem key={s.value} onSelect={() => onMove(deal, s.value)}>
                  {s.label}
                </DropdownItem>
              ))}
            <DropdownSeparator />
            <DropdownItem icon={CheckCircle2} onSelect={() => onMove(deal, 'won')}>
              Mark won
            </DropdownItem>
            <DropdownItem icon={ThumbsDown} onSelect={() => onMove(deal, 'lost')}>
              Mark lost
            </DropdownItem>
          </Dropdown>
        </span>
      )}
      {canMove && <GripVertical className="pointer-events-none absolute right-2 bottom-2 size-3.5 text-subtle opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />}
    </li>
  );
}

/** Drop target at the bottom while dragging: Won / Lost. */
function CloseZone({ stage, label, icon: Icon, tone, onDrop }) {
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        onDrop(stage);
      }}
      className={cn(
        'flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-dashed py-4 text-[13.5px] font-semibold transition-colors',
        tone === 'won' ? 'border-emerald-300 text-emerald-800' : 'border-line-strong text-navy-600',
        over && (tone === 'won' ? 'bg-emerald-50' : 'bg-mist-100')
      )}
    >
      <Icon className="size-4" /> {label}
    </div>
  );
}

/**
 * Open deals in stage columns. Drag a card to another column (or use its menu) to move it;
 * drop on Won / Lost to close it. onMove(deal, stage).
 */
export default function DealBoard({ deals, stages, onOpen, onMove, canMove, loading }) {
  const [dragging, setDragging] = useState(null);
  const [over, setOver] = useState(null);
  const columns = OPEN_STAGES.map((value) => ({ ...(stages.find((s) => s.value === value) || { value, label: value }), deals: deals.filter((d) => d.stage === value) }));

  const drop = (stage) => {
    if (dragging && dragging.stage !== stage) onMove(dragging, stage);
    setDragging(null);
    setOver(null);
  };

  return (
    <div className="space-y-3">
      <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        <div className="grid min-w-[1080px] grid-cols-5 gap-3" role="list" aria-label="Pipeline">
          {columns.map((col) => {
            const total = col.deals.reduce((n, d) => n + d.value, 0);
            return (
              <section
                key={col.value}
                role="listitem"
                aria-label={col.label}
                onDragOver={(e) => {
                  if (!dragging) return;
                  e.preventDefault();
                  setOver(col.value);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setOver(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  drop(col.value);
                }}
                className={cn('flex min-h-[420px] flex-col rounded-2xl bg-mist-100/70 p-2.5 ring-1 ring-line transition-colors', over === col.value && dragging?.stage !== col.value && 'bg-brand-50 ring-brand-300')}
              >
                <header className="mb-2.5 px-1">
                  <p className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-navy-900">{col.label}</span>
                    <span className="rounded-full bg-white px-1.5 py-px text-[11px] font-medium text-navy-700 tabular ring-1 ring-line">{col.deals.length}</span>
                  </p>
                  <p className="mt-0.5 flex items-center justify-between text-[11.5px] text-muted tabular">
                    <span>{shortMoney(total)}</span>
                    <span>{col.probability}%</span>
                  </p>
                </header>
                {loading && !deals.length ? (
                  <div className="space-y-2">
                    {[0, 1].map((i) => (
                      <div key={i} className="h-24 animate-pulse rounded-xl bg-white/70" />
                    ))}
                  </div>
                ) : col.deals.length ? (
                  <ul className="space-y-2">
                    {col.deals.map((d) => (
                      <DealCard key={d.id} deal={d} stages={stages} onOpen={onOpen} onMove={onMove} canMove={canMove} dragging={dragging?.id === d.id} onDragStart={setDragging} onDragEnd={() => { setDragging(null); setOver(null); }} />
                    ))}
                  </ul>
                ) : (
                  <p className="flex flex-1 flex-col items-center justify-center gap-1 px-2 text-center text-[12px] text-subtle">
                    <TrendingUp className="size-4" />
                    No deals here
                  </p>
                )}
              </section>
            );
          })}
        </div>
      </div>
      {dragging && canMove && (
        <div className="flex animate-fade-in gap-3">
          <CloseZone stage="won" label="Drop here: won" icon={CheckCircle2} tone="won" onDrop={drop} />
          <CloseZone stage="lost" label="Drop here: lost" icon={ThumbsDown} tone="lost" onDrop={drop} />
        </div>
      )}
    </div>
  );
}
