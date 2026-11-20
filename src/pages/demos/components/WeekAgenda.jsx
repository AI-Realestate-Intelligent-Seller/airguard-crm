import { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ChevronLeft, ChevronRight, MapPin, Phone, Video } from 'lucide-react';
import { Button, IconButton, Skeleton } from '@/components/ui';
import { brandDot, personName } from '@/components/records';
import { getBookingAgendaAsyncThunk } from '@/redux/pagesSlices/bookingSlice';
import { isSameDay } from '@/utils/format';
import { cn } from '@/utils/cn';

const typeIcons = { virtual: Video, in_person: MapPin, phone: Phone };

/** Monday 00:00 of the week containing `date`. */
export const startOfWeek = (date = new Date()) => {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d;
};

const statusStyles = {
  scheduled: 'border-l-navy-900 bg-white hover:bg-mist-50',
  completed: 'border-l-emerald-500 bg-emerald-50/60 hover:bg-emerald-50',
  no_show: 'border-l-amber-500 bg-amber-50/60 hover:bg-amber-50',
};

/** Seven day columns of scheduled demos. `week` is a Date (Monday). */
export default function WeekAgenda({ week, onWeekChange, ownerId, onOpen, refreshKey }) {
  const dispatch = useDispatch();
  const { agenda, loadings } = useSelector((s) => s.bookings);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => new Date(week.getFullYear(), week.getMonth(), week.getDate() + i)), [week]);
  const to = days[6].getTime() + 864e5;

  useEffect(() => {
    dispatch(getBookingAgendaAsyncThunk({ from: week.toISOString(), to: new Date(to).toISOString(), ...(ownerId && { ownerId }) }));
  }, [dispatch, week, to, ownerId, refreshKey]);

  const shift = (weeks) => onWeekChange(new Date(week.getFullYear(), week.getMonth(), week.getDate() + weeks * 7));
  const thisWeek = isSameDay(week, startOfWeek());
  const label = `${days[0].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${days[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  const loading = loadings.getBookingAgenda && !agenda.length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div className="flex items-center gap-1">
          <IconButton icon={ChevronLeft} label="Previous week" size="sm" onClick={() => shift(-1)} />
          <IconButton icon={ChevronRight} label="Next week" size="sm" onClick={() => shift(1)} />
          <h3 className="ml-2 text-[15px] font-semibold tabular">{label}</h3>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted tabular">{agenda.length} demo{agenda.length === 1 ? '' : 's'} this week</span>
          {!thisWeek && (
            <Button size="sm" variant="secondary" onClick={() => onWeekChange(startOfWeek())}>
              Today
            </Button>
          )}
        </div>
      </div>
      <div className="overflow-x-auto border-t border-line">
        <div className="grid min-w-[880px] grid-cols-7 divide-x divide-line">
          {days.map((day) => {
            const items = agenda.filter((b) => isSameDay(b.scheduledAt, day));
            const today = isSameDay(day, new Date());
            const weekend = day.getDay() === 0 || day.getDay() === 6;
            return (
              <div key={day.toISOString()} className={cn('flex min-h-[340px] flex-col', weekend && 'bg-surface-muted/50')}>
                <div className={cn('sticky top-0 flex items-baseline gap-1.5 border-b border-line px-3 py-2', today && 'bg-brand-50')}>
                  <span className={cn('text-[11px] font-semibold tracking-wide uppercase', today ? 'text-brand-700' : 'text-navy-500')}>{day.toLocaleDateString(undefined, { weekday: 'short' })}</span>
                  <span className={cn('font-display text-lg leading-none font-semibold tabular', today ? 'flex size-7 items-center justify-center rounded-full bg-brand-500 text-sm text-white' : 'text-ink')}>{day.getDate()}</span>
                </div>
                <div className="flex-1 space-y-2 p-2">
                  {loading && <Skeleton className="h-16 w-full" />}
                  {items.map((b) => {
                    const Icon = typeIcons[b.type] || Video;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onOpen(b)}
                        className={cn('block w-full cursor-pointer rounded-lg border border-l-[3px] border-line px-2.5 py-2 text-left shadow-card transition-all hover:-translate-y-px hover:shadow-pop', statusStyles[b.status])}
                      >
                        <p className="flex items-center justify-between gap-1 text-[11.5px] font-semibold text-navy-700 tabular">
                          {new Date(b.scheduledAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                          <Icon className="size-3 text-subtle" />
                        </p>
                        <p className="mt-0.5 truncate text-[12.5px] font-semibold text-ink">{personName(b.contact)}</p>
                        <p className="flex items-center gap-1 truncate text-[11.5px] text-muted">
                          <span className={cn('size-1.5 shrink-0 rounded-full', brandDot(b.brand))} />
                          <span className="truncate">{b.productName || b.contact?.organization?.name || b.reference}</span>
                        </p>
                        {b.owner && <p className="mt-1 truncate text-[11px] text-subtle">with {b.owner.firstName}</p>}
                      </button>
                    );
                  })}
                  {!loading && !items.length && <p className="pt-6 text-center text-[11.5px] text-subtle">—</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
