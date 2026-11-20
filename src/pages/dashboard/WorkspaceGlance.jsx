import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpen, CalendarClock, LifeBuoy, Mails } from 'lucide-react';
import { Skeleton } from '@/components/ui';
import { usePermission } from '@/hooks/usePermission';
import { getBookingStatsAsyncThunk } from '@/redux/pagesSlices/bookingSlice';
import { getTicketStatsAsyncThunk } from '@/redux/pagesSlices/supportSlice';
import { getNewsletterStatsAsyncThunk } from '@/redux/pagesSlices/newsletterSlice';
import { getBooksAsyncThunk } from '@/redux/pagesSlices/bookSlice';

function Tile({ to, icon: Icon, label, value, detail, loading, tone }) {
  return (
    <Link to={to} className="group relative flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-pop">
      <div className="flex items-center justify-between">
        <span className={`flex size-9 items-center justify-center rounded-xl ${tone}`}>
          <Icon className="size-4.5" />
        </span>
        <ArrowUpRight className="size-4 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />
      </div>
      <div>
        <p className="text-[12.5px] font-medium text-muted">{label}</p>
        {loading ? <Skeleton className="mt-1.5 h-7 w-12" /> : <p className="font-display text-[26px] leading-tight font-semibold text-ink tabular">{value}</p>}
        <p className="mt-0.5 truncate text-xs text-subtle">{loading ? ' ' : detail}</p>
      </div>
    </Link>
  );
}

/** One tile per Phase 2 module the user can see — each links to the matching filtered view. */
export default function WorkspaceGlance() {
  const dispatch = useDispatch();
  const canDemos = usePermission('demos:read');
  const canSupport = usePermission('support:read');
  const canNewsletter = usePermission('newsletter:read');
  const canBooks = usePermission('books:read');
  const demos = useSelector((s) => s.bookings.stats);
  const support = useSelector((s) => s.support.stats);
  const news = useSelector((s) => s.newsletter.stats);
  const books = useSelector((s) => s.books);

  useEffect(() => {
    if (canDemos) dispatch(getBookingStatsAsyncThunk());
    if (canSupport) dispatch(getTicketStatsAsyncThunk());
    if (canNewsletter) dispatch(getNewsletterStatsAsyncThunk(30));
    if (canBooks) dispatch(getBooksAsyncThunk({ limit: 100 }));
  }, [dispatch, canDemos, canSupport, canNewsletter, canBooks]);

  const tiles = [
    canDemos && (
      <Tile key="d" to="/demos?status=requested" icon={CalendarClock} tone="bg-aqua-100 text-aqua-700" label="Demos awaiting a time" value={demos?.awaiting} loading={!demos} detail={demos && `${demos.today} scheduled today · ${demos.upcoming} this week`} />
    ),
    canSupport && (
      <Tile key="s" to="/support?view=mine" icon={LifeBuoy} tone="bg-navy-900 text-white" label="Open support tickets" value={support?.open} loading={!support} detail={support && `${support.mine} assigned to you · ${support.unassigned} unassigned`} />
    ),
    canNewsletter && (
      <Tile key="n" to="/newsletter" icon={Mails} tone="bg-emerald-100 text-emerald-700" label="Newsletter subscribers" value={news?.subscribed} loading={!news} detail={news && `+${news.newInPeriod} / −${news.lostInPeriod} in the last 30 days`} />
    ),
    canBooks && (
      <Tile key="b" to="/books" icon={BookOpen} tone="bg-mist-200 text-navy-800" label="Books on the website" value={books.stats?.byStatus?.published ?? 0} loading={!books.loaded} detail={books.loaded && `${books.stats?.byStatus?.draft || 0} drafts`} />
    ),
  ].filter(Boolean);

  if (!tiles.length) return null;
  return (
    <section className="animate-slide-up">
      <h2 className="mb-3 text-[11.5px] font-semibold tracking-[0.12em] text-navy-500 uppercase">At a glance</h2>
      <div className={`grid grid-cols-2 gap-3 ${{ 1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3' }[tiles.length] || 'lg:grid-cols-4'}`}>{tiles}</div>
    </section>
  );
}
