import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, Database, Server, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { Badge, Card, CardBody, CardHeader, EmptyState, RoleBadge, StatCard } from '@/components/ui';
import ActivityFeed from '@/components/activity/ActivityFeed';
import apiService from '@/service';
import { APIurls } from '@/service/constants';
import { getUserStatsAsyncThunk } from '@/redux/pagesSlices/userSlice';
import { getActivityAsyncThunk } from '@/redux/pagesSlices/activitySlice';
import { can, usePermission } from '@/hooks/usePermission';
import { navigation } from '@/config/navigation';
import { relativeTime } from '@/utils/format';
import WorkspaceGlance from './WorkspaceGlance';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

export default function DashboardPage() {
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const stats = useSelector((s) => s.users.stats);
  const activity = useSelector((s) => s.activity);
  const canUsers = usePermission('users:read');
  const canActivity = usePermission('activity:read');
  const [health, setHealth] = useState(null);

  useEffect(() => {
    apiService
      .get(APIurls.health)
      .then(({ data }) => setHealth(data))
      .catch((e) => setHealth(e.response?.data ?? { status: 'down', database: 'unknown' }));
    if (canUsers) dispatch(getUserStatsAsyncThunk());
    if (canActivity) dispatch(getActivityAsyncThunk({ limit: 8 }));
  }, [dispatch, canUsers, canActivity]);

  const modules = navigation.flatMap((s) => s.items).filter((i) => i.to !== '/dashboard' && can(user, i.permission));

  return (
    <div className="space-y-6">
      <section className="relative animate-slide-up overflow-hidden rounded-3xl bg-navy-900 px-7 py-8 text-white">
        <div className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-aqua-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 size-72 rounded-full bg-mist-200/10 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm text-mist-300">{greeting()},</p>
            <h1 className="mt-1 text-3xl font-semibold text-white">{user?.firstName} 👋</h1>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-navy-200">
              Signed in as <RoleBadge role={user?.role} /> · last sign-in {relativeTime(user?.lastLoginAt)}
            </p>
          </div>
          <div className="flex gap-2">
            <Badge tone={health?.status === 'ok' ? 'success' : 'warning'} dot>
              <Server className="size-3" /> API {health?.status ?? '…'}
            </Badge>
            <Badge tone={health?.database === 'up' ? 'success' : 'warning'} dot>
              <Database className="size-3" /> Database {health?.database ?? '…'}
            </Badge>
          </div>
        </div>
      </section>

      <WorkspaceGlance />

      {canUsers && (
        <div className="grid animate-slide-up grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Team members" value={stats?.total ?? '–'} icon={Users} accent="navy" loading={!stats} />
          <StatCard label="Active accounts" value={stats?.active ?? '–'} icon={UserCheck} accent="emerald" loading={!stats} />
          <StatCard label="Active today" value={stats?.activeToday ?? '–'} icon={Activity} accent="accent" loading={!stats} hint="Last 24 hours" />
          <StatCard label="New this month" value={stats?.newThisMonth ?? '–'} icon={ShieldCheck} accent="mist" loading={!stats} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="animate-slide-up lg:col-span-2">
          <CardHeader
            title="Recent activity"
            description="Latest sign-ins and changes across the team"
            action={
              canActivity && (
                <Link to="/activity" className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[13px] font-medium text-navy-700 hover:bg-mist-200 hover:text-ink">
                  View all <ArrowRight className="size-3.5" />
                </Link>
              )
            }
          />
          <CardBody className="py-5">
            {!canActivity ? (
              <EmptyState icon={Activity} title="Activity is restricted" description="Your role doesn't include the activity log." compact />
            ) : !activity.loadings.getActivity && !activity.list.results.length ? (
              <EmptyState icon={Activity} title="No activity yet" compact />
            ) : (
              <ActivityFeed items={activity.list.results.slice(0, 8)} loading={activity.loadings.getActivity && !activity.list.results.length} />
            )}
          </CardBody>
        </Card>

        <Card className="animate-slide-up">
          <CardHeader title="Your workspace" description="Modules available to your role" />
          <CardBody className="space-y-1.5 p-3">
            {modules.map(({ label, to, icon: Icon, soon }) => (
              <Link key={to} to={to} className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-mist-100">
                <span className="flex size-9 items-center justify-center rounded-lg bg-mist-200 text-navy-800 transition-colors group-hover:bg-navy-900 group-hover:text-white">
                  <Icon className="size-4" />
                </span>
                <span className="flex-1 text-[13.5px] font-medium">{label}</span>
                {soon && <Badge size="sm">Soon</Badge>}
                <ArrowRight className="size-4 text-subtle transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
