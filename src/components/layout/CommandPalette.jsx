import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { BookOpen, BookPlus, Boxes, CalendarDays, Contact, CornerDownLeft, Inbox, LifeBuoy, Mail, Megaphone, Newspaper, Search, ShoppingBag, TrendingUp, UserPlus, UserRound } from 'lucide-react';
import { useOverlay } from '@/hooks/useOverlay';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { can } from '@/hooks/usePermission';
import { navigation } from '@/config/navigation';
import { ApiRequests } from '@/service/ApiRequests';
import { Avatar, Badge, Kbd, Spinner } from '@/components/ui';
import { cn } from '@/utils/cn';

/** Record types returned by GET /search, in display order. */
const RECORD_GROUPS = [
  { type: 'deal', title: 'Deals', icon: TrendingUp },
  { type: 'inquiry', title: 'Inquiries', icon: Inbox },
  { type: 'order', title: 'Orders', icon: ShoppingBag },
  { type: 'demo', title: 'Demo bookings', icon: CalendarDays },
  { type: 'ticket', title: 'Support tickets', icon: LifeBuoy },
  { type: 'product', title: 'Products', icon: Boxes },
  { type: 'lead', title: 'Leads', icon: Megaphone },
  { type: 'article', title: 'Articles', icon: Newspaper },
  { type: 'book', title: 'Books', icon: BookOpen },
  { type: 'customer', title: 'Customers', icon: Contact },
  { type: 'subscriber', title: 'Newsletter', icon: Mail },
  { type: 'user', title: 'People', icon: UserRound },
];

const statusTone = (s) =>
  ({ requested: 'accent', new: 'accent', scheduled: 'info', open: 'info', pending: 'warning', no_show: 'warning', completed: 'success', resolved: 'success', confirmed: 'info', processing: 'info', shipped: 'warning', delivered: 'success', published: 'success', subscribed: 'success', active: 'success', won: 'success', qualified: 'info', demo_scheduled: 'info', proposal_sent: 'warning', negotiation: 'warning', contacted: 'info', converted: 'success' })[s] || 'neutral';

/** ⌘K — search records across the CRM, jump to pages, run quick actions. */
export default function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const me = useSelector((s) => s.auth.user);
  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [records, setRecords] = useState([]);
  const [searching, setSearching] = useState(false);
  const q = useDebouncedValue(query.trim(), 200);

  useOverlay(open, onClose, panelRef, { initialFocusRef: inputRef });

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      setRecords([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open || q.length < 2) {
      setRecords([]);
      return undefined;
    }
    let cancelled = false;
    setSearching(true);
    ApiRequests.search(q)
      .then(({ data }) => !cancelled && setRecords(data.results))
      .catch(() => !cancelled && setRecords([]))
      .finally(() => !cancelled && setSearching(false));
    return () => {
      cancelled = true;
    };
  }, [q, open]);

  const groups = useMemo(() => {
    const term = query.trim().toLowerCase();
    const match = (label) => !term || label.toLowerCase().includes(term);
    const pages = navigation
      .flatMap((s) => s.items)
      .filter((i) => can(me, i.permission) && match(i.label))
      .map((i) => ({ id: `page-${i.to}`, label: i.label, icon: i.icon, hint: i.soon ? 'Soon' : 'Page', run: () => navigate(i.to) }));
    const actions = [
      can(me, 'users:create') && { id: 'act-add-user', label: 'Add a new user', icon: UserPlus, hint: 'Action', run: () => navigate('/users?new=1') },
      can(me, 'demos:read') && { id: 'act-demos-week', label: "This week's demos", icon: CalendarDays, hint: 'Action', run: () => navigate('/demos?view=week') },
      can(me, 'support:read') && { id: 'act-my-tickets', label: 'My open tickets', icon: LifeBuoy, hint: 'Action', run: () => navigate('/support?view=mine') },
      can(me, 'books:create') && { id: 'act-add-book', label: 'Add a book', icon: BookPlus, hint: 'Action', run: () => navigate('/books?new=1') },
      { id: 'act-profile', label: 'Open my profile', icon: UserRound, hint: 'Action', run: () => navigate('/profile') },
    ].filter((a) => a && match(a.label));
    // customers have no page yet (Phase 4): open their demos, else their tickets
    const customerUrl = (r) =>
      can(me, 'demos:read') ? `/demos?status=all&q=${encodeURIComponent(r.title)}` : can(me, 'support:read') ? `/support?view=all&q=${encodeURIComponent(r.title)}` : null;
    const recordGroups = RECORD_GROUPS.map((g) => ({
      title: g.title,
      items: records
        .filter((r) => r.type === g.type)
        .map((r) => {
          const url = r.type === 'customer' ? customerUrl(r) : r.url;
          return { id: `${r.type}-${r.id}`, record: r, icon: g.icon, label: r.title, sub: r.subtitle, run: () => url && navigate(url) };
        }),
    }));
    return [
      ...recordGroups,
      { title: 'Pages', items: pages },
      { title: 'Actions', items: actions },
    ].filter((g) => g.items.length);
  }, [query, records, me, navigate]);

  const flat = groups.flatMap((g) => g.items);

  useEffect(() => setActive(0), [query, records.length]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const run = (item) => {
    onClose();
    item.run();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, flat.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && flat[active]) {
      e.preventDefault();
      run(flat[active]);
    }
  };

  if (!open) return null;
  let index = -1;

  return createPortal(
    <div className="fixed inset-0 z-[55] flex items-start justify-center p-4 pt-[12vh]">
      <div className="absolute inset-0 animate-fade-in bg-navy-950/45 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label="Command palette" className="relative w-full max-w-xl animate-scale-in overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
        <div className="flex items-center gap-3 border-b border-line px-4">
          {searching ? <Spinner className="text-navy-400" /> : <Search className="size-4.5 text-navy-400" />}
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search demos, tickets, books, customers, people…"
            className="h-14 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-subtle"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-autocomplete="list"
          />
          <Kbd>Esc</Kbd>
        </div>

        <div ref={listRef} id="palette-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {!flat.length && (
            <p className="px-3 py-10 text-center text-[13px] text-muted">{searching ? 'Searching…' : query.trim().length < 2 ? 'Type at least 2 characters' : `No results for “${query}”`}</p>
          )}
          {groups.map((g) => (
            <div key={g.title} className="mb-1">
              <p className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-subtle uppercase">{g.title}</p>
              {g.items.map((item) => {
                index += 1;
                const i = index;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    data-index={i}
                    onMouseMove={() => setActive(i)}
                    onClick={() => run(item)}
                    className={cn('flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left', i === active && 'bg-mist-200')}
                  >
                    {item.record?.type === 'user' || item.record?.type === 'customer' ? (
                      <Avatar user={{ id: item.record.id, firstName: item.label.split(' ')[0], lastName: item.label.split(' ')[1], avatarUrl: item.record.avatarUrl }} size="sm" />
                    ) : (
                      <span className="flex size-8 items-center justify-center rounded-lg bg-mist-200 text-navy-700">
                        <Icon className="size-4" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-ink">{item.label}</span>
                      {item.sub && <span className="block truncate text-xs text-muted">{item.sub}</span>}
                    </span>
                    {item.record ? (
                      item.record.status && (
                        <Badge size="sm" tone={statusTone(item.record.status)}>
                          {item.record.status.replace('_', '-')}
                        </Badge>
                      )
                    ) : (
                      <span className="text-xs text-subtle">{item.hint}</span>
                    )}
                    {i === active && <CornerDownLeft className="size-3.5 text-navy-400" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-4 border-t border-line bg-surface-muted px-4 py-2 text-[11.5px] text-muted">
          <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> navigate</span>
          <span className="flex items-center gap-1"><Kbd>↵</Kbd> open</span>
          <span className="flex items-center gap-1"><Kbd>Esc</Kbd> close</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
