import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Check, Info, ShieldCheck } from 'lucide-react';
import { Card, CardBody, CardHeader, PageHeader, RoleBadge } from '@/components/ui';
import PermissionMatrix from '@/components/roles/PermissionMatrix';
import { summarizePermissions } from '@/utils/permissions';

/** Read-only view of everything the signed-in user's role allows. */
export default function MyPermissionsPage() {
  const user = useSelector((s) => s.auth.user);
  const { modules, actionLabels } = useSelector((s) => s.meta.permissions);
  if (!user) return null;
  const full = user.permissions?.includes('*');
  const summary = summarizePermissions(user.permissions, modules, actionLabels);

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Account' }, { label: 'My profile', to: '/profile' }, { label: 'My permissions' }]}
        title="My permissions"
        description="What your role lets you see and do in AirGuard CRM."
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <Card className="animate-slide-up">
            <CardBody className="space-y-3 p-5">
              <p className="text-xs font-medium text-muted">Your role</p>
              <RoleBadge role={user.role} />
              <p className="text-[13px] text-navy-700">
                {full ? 'Full access to every module and setting.' : `Access to ${summary.length} of ${modules.length} modules.`}
              </p>
              <p className="flex gap-2 rounded-lg bg-mist-100 p-3 text-xs text-navy-700">
                <Info className="mt-px size-3.5 shrink-0" />
                Permissions come from your role. Ask an administrator if you need access to something else.
              </p>
            </CardBody>
          </Card>
          <Card className="animate-slide-up">
            <CardHeader title="At a glance" icon={ShieldCheck} />
            <CardBody className="space-y-2.5">
              {summary.map((m) => (
                <div key={m.module} className="flex items-start justify-between gap-3 text-[13px]">
                  <span className="font-medium text-ink">{m.label}</span>
                  <span className="text-right text-xs text-muted">{m.full ? <span className="inline-flex items-center gap-1 font-semibold text-emerald-700"><Check className="size-3.5" /> Full access</span> : m.actions.join(', ')}</span>
                </div>
              ))}
            </CardBody>
          </Card>
        </div>
        <Card className="animate-slide-up lg:col-span-2">
          <CardHeader title="Permission details" description="Every module and action, with what your role includes." />
          <CardBody className="p-3">
            <PermissionMatrix value={user.permissions} locked={full} />
          </CardBody>
        </Card>
      </div>
      <p className="mt-6 text-center text-xs text-subtle">
        <Link to="/profile" className="hover:text-ink hover:underline">← Back to my profile</Link>
      </p>
    </div>
  );
}
