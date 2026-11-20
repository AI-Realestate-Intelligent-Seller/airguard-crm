import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Crown, Lock, Plus, ShieldCheck, Users } from 'lucide-react';
import { Badge, Button, Card, CardHeader, PageHeader, Skeleton, Tooltip } from '@/components/ui';
import { getRolesAsyncThunk } from '@/redux/pagesSlices/roleSlice';
import { usePermission } from '@/hooks/usePermission';
import { roleColor } from '@/utils/colors';
import { expandPermissions } from '@/utils/permissions';
import { cn } from '@/utils/cn';
import RoleEditorDrawer from './RoleEditorDrawer';

export default function RolesPage() {
  const dispatch = useDispatch();
  const { list: roles, loaded } = useSelector((s) => s.roles);
  const { modules } = useSelector((s) => s.meta.permissions);
  const canManage = usePermission('roles:manage');
  const [editing, setEditing] = useState(undefined); // undefined closed · null new · role

  useEffect(() => {
    dispatch(getRolesAsyncThunk({ force: true }));
  }, [dispatch]);

  const total = modules.reduce((n, m) => n + m.actions.length, 0) || 1;
  const coverage = (role) => Math.round((expandPermissions(role.permissions, modules).length / total) * 100);

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Administration' }, { label: 'Roles & permissions' }]}
        title="Roles & permissions"
        description="Roles bundle permissions for a type of work. Assign one role per team member — change a role here and everyone with it updates instantly."
        actions={
          canManage && (
            <Button variant="accent" icon={Plus} onClick={() => setEditing(null)}>
              New role
            </Button>
          )
        }
      />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {!loaded &&
          Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
        {roles.map((role, i) => {
          const c = roleColor(role.color);
          const pct = coverage(role);
          const isSuper = role.permissions.includes('*');
          return (
            <Card
              key={role.id}
              as="button"
              type="button"
              onClick={() => setEditing(role)}
              style={{ animationDelay: `${i * 30}ms` }}
              className="group flex animate-slide-up cursor-pointer flex-col overflow-hidden text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-pop"
            >
              <span className={cn('h-1 w-full', c.bar)} />
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className={cn('flex size-10 items-center justify-center rounded-xl', c.soft)}>
                    {isSuper ? <Crown className={cn('size-5', c.text)} /> : <ShieldCheck className={cn('size-5', c.text)} />}
                  </span>
                  <div className="flex gap-1.5">
                    {role.isLocked && (
                      <Tooltip content="Permissions are locked">
                        <span className="flex size-6 items-center justify-center rounded-full bg-mist-200 text-navy-600">
                          <Lock className="size-3" />
                        </span>
                      </Tooltip>
                    )}
                    <Badge tone={role.isSystem ? 'neutral' : 'accent'} size="sm">
                      {role.isSystem ? 'Built-in' : 'Custom'}
                    </Badge>
                  </div>
                </div>
                <h3 className="mt-3 text-base font-semibold">{role.name}</h3>
                <p className="mt-1 line-clamp-2 flex-1 text-[13px] text-muted">{role.description || 'No description'}</p>
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted">Access coverage</span>
                    <span className="font-semibold text-ink tabular">{pct}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-mist-200">
                    <span className={cn('block h-full rounded-full transition-all duration-700', c.bar)} style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
                  <Link
                    to={`/users?role=${role.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 font-medium text-navy-700 hover:text-ink hover:underline"
                  >
                    <Users className="size-3.5" />
                    {role.userCount} member{role.userCount === 1 ? '' : 's'}
                  </Link>
                  <span className="font-medium text-navy-500 opacity-0 transition-opacity group-hover:opacity-100">{canManage ? 'Edit →' : 'View →'}</span>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {loaded && modules.length > 0 && (
        <Card className="animate-slide-up">
          <CardHeader title="Access overview" description="Compare what each role can do in every module at a glance." />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-separate border-spacing-0 text-left">
              <thead>
                <tr>
                  <th className="sticky left-0 z-[1] border-b border-line bg-surface-muted px-5 py-2.5 text-[11.5px] font-semibold tracking-wide text-navy-500 uppercase">Module</th>
                  {roles.map((r) => (
                    <th key={r.id} className="border-b border-line bg-surface-muted px-3 py-2.5 text-center text-xs font-semibold text-navy-700">
                      <span className="inline-flex items-center gap-1.5">
                        <span className={cn('size-2 rounded-full', roleColor(r.color).dot)} />
                        {r.name}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {modules.map((m) => (
                  <tr key={m.key} className="hover:bg-mist-50">
                    <td className="sticky left-0 border-b border-line bg-surface px-5 py-3 text-[13.5px] font-medium">{m.label}</td>
                    {roles.map((r) => {
                      const granted = expandPermissions(r.permissions, [m]);
                      const level = granted.length === m.actions.length ? 'full' : granted.length ? 'partial' : 'none';
                      return (
                        <td key={r.id} className="border-b border-line px-3 py-3 text-center">
                          <Tooltip content={level === 'none' ? 'No access' : granted.map((p) => p.split(':')[1]).join(', ')}>
                            <span
                              className={cn(
                                'inline-flex h-6 min-w-14 items-center justify-center rounded-full px-2 text-[11px] font-semibold',
                                level === 'full' && 'bg-emerald-100 text-emerald-800',
                                level === 'partial' && 'bg-amber-100 text-amber-800',
                                level === 'none' && 'text-navy-300'
                              )}
                            >
                              {level === 'full' ? 'Full' : level === 'partial' ? `${granted.length}/${m.actions.length}` : '—'}
                            </span>
                          </Tooltip>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <RoleEditorDrawer open={editing !== undefined} role={editing} onClose={() => setEditing(undefined)} readOnly={!canManage} />
    </div>
  );
}
