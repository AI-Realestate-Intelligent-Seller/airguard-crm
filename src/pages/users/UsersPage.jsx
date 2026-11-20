import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MoreHorizontal, Plus, Sparkles, UserCheck, UserX, Users as UsersIcon, X, SearchX } from 'lucide-react';
import {
  Avatar,
  Button,
  Card,
  DataTable,
  Dropdown,
  EmptyState,
  IconButton,
  Kbd,
  PageHeader,
  Pagination,
  RoleBadge,
  SearchInput,
  SegmentedControl,
  Select,
  StatCard,
  StatusBadge,
  Tooltip,
} from '@/components/ui';
import { getUsersAsyncThunk, getUserStatsAsyncThunk } from '@/redux/pagesSlices/userSlice';
import { usePermission } from '@/hooks/usePermission';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useHotkey } from '@/hooks/useHotkey';
import { formatDate, formatDateTime, isUserOnline, relativeTime } from '@/utils/format';
import { roleColor } from '@/utils/colors';
import AddUserWizard from './components/AddUserWizard';
import TeamComposition from './components/TeamComposition';
import { useUserActions } from './components/useUserActions';

const DEFAULTS = { q: '', role: '', status: '', dept: '', sort: 'createdAt:desc', page: '1', limit: '10' };

/** Filters live in the URL → shareable links, working back button. */
function useUrlFilters() {
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(Object.entries(DEFAULTS).map(([k, d]) => [k, params.get(k) ?? d]));
  const setFilters = useCallback(
    (patch, { resetPage = true } = {}) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries({ ...(resetPage && { page: '1' }), ...patch }).forEach(([k, v]) => {
            if (v === '' || v === undefined || v === null || String(v) === DEFAULTS[k]) next.delete(k);
            else next.set(k, String(v));
          });
          return next;
        },
        { replace: true }
      );
    },
    [setParams]
  );
  return [filters, setFilters];
}

export default function UsersPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { list, stats, loadings } = useSelector((s) => s.users);
  const roles = useSelector((s) => s.roles.list);
  const departments = useSelector((s) => s.meta.departments);
  const canCreate = usePermission('users:create');

  const [filters, setFilters] = useUrlFilters();
  const [search, setSearch] = useState(filters.q);
  const debouncedSearch = useDebouncedValue(search, 300);
  const [wizardOpen, setWizardOpen] = useState(false);
  const searchRef = useRef(null);

  // ⌘K "Add a new user" lands here with ?new=1
  const [rawParams, setRawParams] = useSearchParams();
  useEffect(() => {
    if (rawParams.get('new') === '1') {
      if (canCreate) setWizardOpen(true);
      const next = new URLSearchParams(rawParams);
      next.delete('new');
      setRawParams(next, { replace: true });
    }
  }, [rawParams, setRawParams, canCreate]);

  useHotkey('/', () => searchRef.current?.focus());
  useHotkey('n', () => canCreate && setWizardOpen(true));

  useEffect(() => {
    if (debouncedSearch !== filters.q) setFilters({ q: debouncedSearch });
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const query = useMemo(
    () => ({
      page: Number(filters.page),
      limit: Number(filters.limit),
      sortBy: filters.sort,
      ...(filters.q && { search: filters.q }),
      ...(filters.role && { roleId: filters.role }),
      ...(filters.status && { status: filters.status }),
      ...(filters.dept && { department: filters.dept }),
    }),
    [filters.page, filters.limit, filters.sort, filters.q, filters.role, filters.status, filters.dept]
  );

  const load = useCallback(() => {
    dispatch(getUsersAsyncThunk(query));
    dispatch(getUserStatsAsyncThunk());
  }, [dispatch, query]);

  useEffect(() => {
    load();
  }, [load]);

  const actions = useUserActions({ onChanged: () => dispatch(getUserStatsAsyncThunk()), onDeleted: load });

  const activeFilters = [
    filters.q && { key: 'q', label: `“${filters.q}”`, clear: () => { setSearch(''); setFilters({ q: '' }); } },
    filters.role && { key: 'role', label: roles.find((r) => r.id === filters.role)?.name || 'Role', clear: () => setFilters({ role: '' }) },
    filters.status && { key: 'status', label: filters.status === 'active' ? 'Active' : 'Inactive', clear: () => setFilters({ status: '' }) },
    filters.dept && { key: 'dept', label: filters.dept, clear: () => setFilters({ dept: '' }) },
  ].filter(Boolean);

  const clearAll = () => {
    setSearch('');
    setFilters({ q: '', role: '', status: '', dept: '' });
  };

  const columns = [
    {
      key: 'firstName',
      header: 'Member',
      sortable: true,
      cell: (u) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar user={u} online={isUserOnline(u)} />
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{u.fullName}</p>
            <p className="truncate text-[12.5px] text-muted">{u.email}</p>
          </div>
        </div>
      ),
    },
    { key: 'role', header: 'Role', cell: (u) => <RoleBadge role={u.role} /> },
    {
      key: 'jobTitle',
      header: 'Position',
      sortable: true,
      cell: (u) =>
        u.jobTitle || u.department ? (
          <div className="min-w-0">
            <p className="truncate text-ink">{u.jobTitle || '—'}</p>
            <p className="truncate text-[12.5px] text-muted">{u.department}</p>
          </div>
        ) : (
          <span className="text-subtle">—</span>
        ),
    },
    { key: 'isActive', header: 'Status', sortable: true, cell: (u) => <StatusBadge active={u.isActive} /> },
    {
      key: 'lastActiveAt',
      header: 'Last active',
      sortable: true,
      cell: (u) => (
        <Tooltip content={u.lastActiveAt ? formatDateTime(u.lastActiveAt) : 'Has not signed in yet'}>
          <span className={isUserOnline(u) ? 'font-medium text-emerald-700' : 'text-navy-600'}>
            {isUserOnline(u) ? 'Online now' : relativeTime(u.lastActiveAt)}
          </span>
        </Tooltip>
      ),
    },
    { key: 'createdAt', header: 'Joined', sortable: true, cell: (u) => <span className="text-navy-600 tabular">{formatDate(u.createdAt)}</span> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      className: 'w-14',
      cell: (u) => (
        <Dropdown label={`Actions for ${u.fullName}`} trigger={<IconButton icon={MoreHorizontal} label={`Actions for ${u.fullName}`} size="sm" />}>
          {actions.menuItems(u)}
        </Dropdown>
      ),
    },
  ];

  const statusCounts = stats ? { '': stats.total, active: stats.active, inactive: stats.inactive } : {};

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Administration' }, { label: 'Users' }]}
        title="Team members"
        description="Everyone who can sign in to AirGuard CRM, their roles and what they've been up to."
        actions={
          canCreate && (
            <Tooltip content={<span className="flex items-center gap-1.5">Shortcut <Kbd className="h-4 border-navy-700 bg-navy-800 text-white shadow-none">N</Kbd></span>}>
              <Button variant="accent" icon={Plus} onClick={() => setWizardOpen(true)}>
                Add user
              </Button>
            </Tooltip>
          )
        }
      />

      <div className="mb-6 grid animate-slide-up grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total members" value={stats?.total ?? '–'} icon={UsersIcon} accent="navy" loading={!stats} onClick={() => setFilters({ status: '' })} active={!filters.status} />
        <StatCard label="Active" value={stats?.active ?? '–'} icon={UserCheck} accent="emerald" loading={!stats} onClick={() => setFilters({ status: 'active' })} active={filters.status === 'active'} hint={stats ? `${stats.activeToday} active in the last 24h` : undefined} />
        <StatCard label="Inactive" value={stats?.inactive ?? '–'} icon={UserX} accent="mist" loading={!stats} onClick={() => setFilters({ status: 'inactive' })} active={filters.status === 'inactive'} hint="Cannot sign in" />
        <StatCard label="Joined this month" value={stats?.newThisMonth ?? '–'} icon={Sparkles} accent="accent" loading={!stats} hint="Last 30 days" />
      </div>

      <Card className="animate-slide-up">
        <TeamComposition roles={roles} byRole={stats?.byRole} total={stats?.total} activeRoleId={filters.role} onSelect={(id) => setFilters({ role: id })} />

        <div className="flex flex-col gap-3 border-y border-line bg-surface-muted/60 px-5 py-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1 lg:max-w-sm">
            <SearchInput ref={searchRef} value={search} onChange={setSearch} placeholder="Search name, email, title or phone…" aria-label="Search users" />
            {!search && <Kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 sm:inline-flex">/</Kbd>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              size="sm"
              className="w-44"
              aria-label="Filter by role"
              value={filters.role}
              onChange={(v) => setFilters({ role: v })}
              options={[{ value: '', label: 'All roles' }, ...roles.map((r) => ({ value: r.id, label: r.name, dot: roleColor(r.color).dot }))]}
            />
            <Select
              size="sm"
              className="w-44"
              aria-label="Filter by department"
              value={filters.dept}
              onChange={(v) => setFilters({ dept: v })}
              options={[{ value: '', label: 'All departments' }, ...departments.map((d) => ({ value: d, label: d }))]}
            />
            <SegmentedControl
              size="sm"
              aria-label="Status"
              value={filters.status}
              onChange={(v) => setFilters({ status: v })}
              items={[
                { value: '', label: 'All', count: statusCounts[''] },
                { value: 'active', label: 'Active', count: statusCounts.active },
                { value: 'inactive', label: 'Inactive', count: statusCounts.inactive },
              ]}
            />
          </div>
        </div>

        {activeFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-2.5 text-xs">
            <span className="text-muted">
              <span className="font-semibold text-ink tabular">{list.totalResults}</span> result{list.totalResults === 1 ? '' : 's'} for
            </span>
            {activeFilters.map((f) => (
              <span key={f.key} className="inline-flex animate-scale-in items-center gap-1 rounded-full bg-navy-900 py-0.5 pr-1 pl-2.5 font-medium text-white">
                {f.label}
                <button type="button" onClick={f.clear} className="cursor-pointer rounded-full p-0.5 hover:bg-navy-700" aria-label={`Remove filter ${f.label}`}>
                  <X className="size-3" />
                </button>
              </span>
            ))}
            <button type="button" onClick={clearAll} className="ml-1 cursor-pointer font-medium text-navy-600 hover:text-ink hover:underline">
              Clear all
            </button>
          </div>
        )}

        <DataTable
          columns={columns}
          rows={list.results}
          loading={loadings.getUsers}
          sort={filters.sort}
          onSortChange={(sort) => setFilters({ sort }, { resetPage: false })}
          onRowClick={(u) => navigate(`/users/${u.id}`)}
          rowClassName={(u) => (!u.isActive ? '[&_td]:opacity-70' : undefined)}
          empty={
            activeFilters.length ? (
              <EmptyState icon={SearchX} title="No members match these filters" description="Try a different search term or clear the filters." action={<Button variant="secondary" onClick={clearAll}>Clear filters</Button>} compact />
            ) : (
              <EmptyState
                icon={UsersIcon}
                title="No team members yet"
                description="Invite your team and give each person a role that matches their work."
                action={canCreate && <Button variant="accent" icon={Plus} onClick={() => setWizardOpen(true)}>Add the first user</Button>}
              />
            )
          }
        />

        <div className="border-t border-line">
          <Pagination
            {...list}
            onPageChange={(page) => setFilters({ page }, { resetPage: false })}
            onLimitChange={(limit) => setFilters({ limit })}
          />
        </div>
      </Card>

      <AddUserWizard open={wizardOpen} onClose={() => setWizardOpen(false)} onCreated={load} />
      {actions.dialogs}
    </div>
  );
}
