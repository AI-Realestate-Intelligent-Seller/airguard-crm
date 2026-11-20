import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowRight, Minus, Plus, ShieldCheck } from 'lucide-react';
import { Button, Modal, ModalBody, ModalFooter, RoleBadge } from '@/components/ui';
import RoleOptionCard from '@/components/roles/RoleOptionCard';
import { changeUserRoleAsyncThunk } from '@/redux/pagesSlices/userSlice';
import { permissionDiff, permissionLabel } from '@/utils/permissions';
import { assignableRole } from './userAccess';

/** Pick a new role and preview exactly which permissions are gained / lost. */
export default function ChangeRoleDialog({ user, open, onClose, onSaved }) {
  const dispatch = useDispatch();
  const me = useSelector((s) => s.auth.user);
  const roles = useSelector((s) => s.roles.list);
  const { modules, actionLabels } = useSelector((s) => s.meta.permissions);
  const saving = useSelector((s) => s.users.loadings.changeUserRole);
  const [roleId, setRoleId] = useState(user?.roleId);

  useEffect(() => {
    if (open) setRoleId(user?.roleId);
  }, [open, user]);

  const target = roles.find((r) => r.id === roleId);
  const current = roles.find((r) => r.id === user?.roleId) || user?.role;
  const diff = useMemo(() => permissionDiff(current?.permissions, target?.permissions, modules), [current, target, modules]);
  const unchanged = roleId === user?.roleId;

  const submit = async () => {
    const result = await dispatch(changeUserRoleAsyncThunk({ id: user.id, roleId }));
    if (!result.error) {
      onSaved?.();
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="lg" icon={ShieldCheck} title="Change role" description={`Choose what ${user?.fullName} can access in the CRM.`}>
      <ModalBody>
        <div role="radiogroup" aria-label="Roles" className="grid gap-2.5 sm:grid-cols-2">
          {roles.map((role) => (
            <RoleOptionCard
              key={role.id}
              role={role}
              selected={role.id === roleId}
              onSelect={(r) => setRoleId(r.id)}
              disabled={!assignableRole(me, role)}
              disabledReason="Only a Super Admin can assign this role"
            />
          ))}
        </div>

        {!unchanged && target && (
          <div className="mt-5 animate-slide-up rounded-xl border border-line bg-surface-muted p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px] font-medium">
              <RoleBadge role={current} />
              <ArrowRight className="size-4 text-subtle" />
              <RoleBadge role={target} />
            </div>
            {!diff.gained.length && !diff.lost.length ? (
              <p className="text-[13px] text-muted">Both roles grant the same permissions.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-emerald-700">Gains {diff.gained.length}</p>
                  <ul className="space-y-1">
                    {diff.gained.slice(0, 8).map((p) => (
                      <li key={p} className="flex items-center gap-1.5 text-xs text-navy-700">
                        <Plus className="size-3 text-emerald-600" /> {permissionLabel(p, modules, actionLabels)}
                      </li>
                    ))}
                    {diff.gained.length > 8 && <li className="text-xs text-subtle">+{diff.gained.length - 8} more</li>}
                  </ul>
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-danger-700">Loses {diff.lost.length}</p>
                  <ul className="space-y-1">
                    {diff.lost.slice(0, 8).map((p) => (
                      <li key={p} className="flex items-center gap-1.5 text-xs text-navy-700">
                        <Minus className="size-3 text-danger-600" /> {permissionLabel(p, modules, actionLabels)}
                      </li>
                    ))}
                    {diff.lost.length > 8 && <li className="text-xs text-subtle">+{diff.lost.length - 8} more</li>}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={submit} loading={saving} disabled={unchanged}>
          {target && !unchanged ? `Make ${target.name}` : 'Change role'}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
