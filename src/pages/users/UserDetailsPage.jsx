import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Activity, AtSign, Briefcase, Building2, CalendarDays, Clock, Fingerprint, History, LogIn, MonitorSmartphone, MoreHorizontal, Pencil, Phone, PowerOff, ShieldCheck, UserRound, UserX } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CopyButton,
  Dropdown,
  EmptyState,
  IconButton,
  PageHeader,
  RoleBadge,
  SegmentedControl,
  Skeleton,
  StatusBadge,
  Tabs,
  Tooltip,
} from '@/components/ui';
import ActivityFeed from '@/components/activity/ActivityFeed';
import PermissionMatrix from '@/components/roles/PermissionMatrix';
import { clearCurrentUser, getUserActivityAsyncThunk, getUserAsyncThunk } from '@/redux/pagesSlices/userSlice';
import { formatDate, formatDateTime, fullName, isUserOnline, relativeTime } from '@/utils/format';
import { summarizePermissions } from '@/utils/permissions';
import { useUserActions } from './components/useUserActions';

const SCOPES = [
  { value: 'all', label: 'All' },
  { value: 'performed', label: 'Performed' },
  { value: 'received', label: 'About them' },
];

export default function UserDetailsPage() {
  const { userId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { current: user, activity, loadings, errors } = useSelector((s) => s.users);
  const { modules, actionLabels } = useSelector((s) => s.meta.permissions);
  const [tab, setTab] = useState('activity');
  const [scope, setScope] = useState('all');

  const actions = useUserActions({
    onDeleted: () => navigate('/users', { replace: true }),
    onChanged: () => dispatch(getUserActivityAsyncThunk({ id: userId, scope })),
  });

  useEffect(() => {
    dispatch(getUserAsyncThunk(userId));
    return () => dispatch(clearCurrentUser());
  }, [dispatch, userId]);

  useEffect(() => {
    dispatch(getUserActivityAsyncThunk({ id: userId, scope }));
  }, [dispatch, userId, scope]);

  if (errors.getUser && !user) {
    return (
      <Card>
        <EmptyState
          icon={UserX}
          title="User not found"
          description="This account may have been deleted, or the link is wrong."
          action={<Button variant="secondary" onClick={() => navigate('/users')}>Back to users</Button>}
        />
      </Card>
    );
  }

  if (!user) return <DetailsSkeleton />;

  const access = actions.access(user);
  const online = isUserOnline(user);
  const summary = summarizePermissions(user.role?.permissions, modules, actionLabels);
  const isSuper = user.role?.permissions?.includes('*');
  const menu = actions.menuItems(user, { includeView: false }).filter((item) => !['edit', 'role'].includes(item.key));
  if (menu[0]?.key === 'sep') menu.shift();

  return (
    <div>
      <PageHeader breadcrumbs={[{ label: 'Users', to: '/users' }, { label: user.fullName }]} title="" />

      {/* Hero */}
      <Card className="relative -mt-4 mb-6 animate-slide-up overflow-hidden">
        <div className="h-20 bg-[radial-gradient(120%_140%_at_0%_0%,var(--color-navy-800)_0%,var(--color-navy-900)_55%,var(--color-navy-950)_100%)]">
          <div className="h-full w-full bg-[radial-gradient(60%_120%_at_100%_0%,rgb(27_166_181/0.35),transparent_60%)]" />
        </div>
        <div className="flex flex-col gap-4 px-6 pb-5 sm:flex-row sm:items-end">
          <div className="-mt-10 rounded-full ring-4 ring-white">
            <Avatar user={user} size="xl" online={online} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold">{user.fullName}</h1>
              {access.self && <Badge tone="info">You</Badge>}
            </div>
            <p className="mt-0.5 text-[13.5px] text-muted">{[user.jobTitle, user.department].filter(Boolean).join(' · ') || 'No position set'}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <RoleBadge role={user.role} />
              <StatusBadge active={user.isActive} />
              <span className="text-xs text-muted">{online ? <span className="font-medium text-emerald-700">● Online now</span> : `Last active ${relativeTime(user.lastActiveAt)}`}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {access.edit && (
              <Button variant="secondary" icon={Pencil} onClick={() => actions.open('edit', user)}>
                Edit
              </Button>
            )}
            {access.changeRole && (
              <Button icon={ShieldCheck} onClick={() => actions.open('role', user)}>
                Change role
              </Button>
            )}
            {menu.length > 0 && (
              <Dropdown label="More actions" trigger={<IconButton icon={MoreHorizontal} label="More actions" variant="secondary" />}>
                {menu}
              </Dropdown>
            )}
          </div>
        </div>
        {access.guarded && (
          <p className="border-t border-line bg-surface-muted px-6 py-2.5 text-xs text-muted">Only a Super Admin can make changes to this account.</p>
        )}
      </Card>

      {!user.isActive && (
        <div className="mb-6 flex animate-slide-up flex-wrap items-center gap-3 rounded-2xl border border-danger-200 bg-danger-50 px-5 py-3.5">
          <PowerOff className="size-5 text-danger-700" />
          <p className="flex-1 text-[13.5px] text-danger-900">
            <span className="font-semibold">This account is deactivated.</span> {user.firstName} can’t sign in until it is activated again.
          </p>
          {access.toggleStatus && (
            <Button size="sm" variant="secondary" onClick={() => actions.open('status', user)}>
              Activate account
            </Button>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card className="animate-slide-up">
            <div className="px-5 pt-2">
              <Tabs
                value={tab}
                onChange={setTab}
                items={[
                  { value: 'activity', label: 'Activity', icon: History, count: activity.totalResults || undefined },
                  { value: 'permissions', label: 'Permissions', icon: ShieldCheck },
                ]}
              />
            </div>

            {tab === 'activity' && (
              <CardBody className="pt-5">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[13px] text-muted">
                    {scope === 'performed' ? `Things ${user.firstName} did in the CRM` : scope === 'received' ? `Changes made to ${user.firstName}'s account` : 'Everything involving this member'}
                  </p>
                  <SegmentedControl size="sm" aria-label="Activity scope" items={SCOPES} value={scope} onChange={setScope} />
                </div>
                {!loadings.getUserActivity && !activity.results.length ? (
                  <EmptyState icon={Activity} title="No activity yet" description="Sign-ins and changes will appear here." compact />
                ) : (
                  <>
                    <ActivityFeed items={activity.results} loading={loadings.getUserActivity && !activity.results.length} />
                    {activity.page < activity.totalPages && (
                      <div className="mt-6 text-center">
                        <Button
                          variant="secondary"
                          size="sm"
                          loading={loadings.getUserActivity}
                          onClick={() => dispatch(getUserActivityAsyncThunk({ id: userId, scope, page: activity.page + 1, append: true }))}
                        >
                          Load older activity
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </CardBody>
            )}

            {tab === 'permissions' && (
              <CardBody className="space-y-4 pt-5">
                <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-surface-muted p-4">
                  <div>
                    <RoleBadge role={user.role} />
                    <p className="mt-1.5 max-w-lg text-[13px] text-muted">
                      {isSuper ? 'Full, unrestricted access to every module and setting.' : `${summary.length} module${summary.length === 1 ? '' : 's'} available through the ${user.role?.name} role.`}
                    </p>
                  </div>
                  {access.changeRole && (
                    <Button size="sm" variant="secondary" icon={ShieldCheck} onClick={() => actions.open('role', user)}>
                      Change role
                    </Button>
                  )}
                </div>
                <PermissionMatrix value={user.role?.permissions} locked={isSuper} />
              </CardBody>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="animate-slide-up">
            <CardHeader title="Contact" icon={UserRound} />
            <CardBody className="space-y-3.5">
              <InfoRow icon={AtSign} label="Email" value={<a href={`mailto:${user.email}`} className="hover:underline">{user.email}</a>} copy={user.email} />
              <InfoRow icon={Phone} label="Phone" value={user.phone} copy={user.phone} />
              <InfoRow icon={Briefcase} label="Job title" value={user.jobTitle} />
              <InfoRow icon={Building2} label="Department" value={user.department} />
            </CardBody>
          </Card>

          <Card className="animate-slide-up">
            <CardHeader title="Account" icon={Fingerprint} />
            <CardBody className="space-y-3.5">
              <InfoRow icon={CalendarDays} label="Member since" value={formatDate(user.createdAt)} />
              <InfoRow
                icon={UserRound}
                label="Added by"
                value={user.createdBy ? <Link to={`/users/${user.createdBy.id}`} className="hover:underline">{fullName(user.createdBy)}</Link> : 'System'}
              />
              <InfoRow icon={LogIn} label="Last sign-in" value={user.lastLoginAt ? <Tooltip content={formatDateTime(user.lastLoginAt)}><span>{relativeTime(user.lastLoginAt)}</span></Tooltip> : 'Never'} />
              <InfoRow icon={ShieldCheck} label="Two-step verification" value={user.totpEnabled && user.emailTwoFactorEnabled ? 'App + email' : user.totpEnabled ? 'Authenticator app' : user.emailTwoFactorEnabled ? 'Email codes' : 'Off'} />
              <InfoRow icon={Clock} label="Last active" value={online ? 'Online now' : relativeTime(user.lastActiveAt)} />
              <InfoRow
                icon={MonitorSmartphone}
                label="Signed-in sessions"
                value={
                  <span className="flex items-center gap-2">
                    <span className="tabular">{user.activeSessions ?? 0}</span>
                    {access.revokeSessions && user.activeSessions > 0 && (
                      <button type="button" onClick={() => actions.open('sessions', user)} className="cursor-pointer text-xs font-medium text-danger-700 hover:underline">
                        Sign out all
                      </button>
                    )}
                  </span>
                }
              />
              <InfoRow icon={Fingerprint} label="User ID" value={<span className="font-mono text-xs">{user.id.slice(0, 8)}…</span>} copy={user.id} />
            </CardBody>
          </Card>
        </div>
      </div>

      {actions.dialogs}
    </div>
  );
}

function InfoRow({ icon: Icon, label, value, copy }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-mist-200 text-navy-600">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted">{label}</p>
        <div className="truncate text-[13.5px] font-medium text-ink">{value || <span className="font-normal text-subtle">Not set</span>}</div>
      </div>
      {copy && value && <CopyButton value={copy} label={`Copy ${label.toLowerCase()}`} size="xs" />}
    </div>
  );
}

function DetailsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-4 w-40" />
      <Card className="overflow-hidden">
        <Skeleton className="h-20 rounded-none" />
        <div className="flex items-end gap-4 px-6 pb-5">
          <Skeleton className="-mt-10 size-20 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>
        </div>
      </Card>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}
