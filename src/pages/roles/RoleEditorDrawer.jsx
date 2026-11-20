import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Check, Lock, Trash2 } from 'lucide-react';
import { Badge, Button, ConfirmDialog, Drawer, Field, Input, Textarea } from '@/components/ui';
import PermissionMatrix from '@/components/roles/PermissionMatrix';
import { createRoleAsyncThunk, deleteRoleAsyncThunk, updateRoleAsyncThunk } from '@/redux/pagesSlices/roleSlice';
import { authenticateAsyncThunk } from '@/redux/pagesSlices/authSlice';
import { roleColor } from '@/utils/colors';
import { expandPermissions } from '@/utils/permissions';
import { cn } from '@/utils/cn';

const blank = { name: '', description: '', color: 'sky', permissions: ['dashboard:read'] };

/** Create or edit a role. `role` = null → create. `readOnly` for users without roles:manage. */
export default function RoleEditorDrawer({ open, role, onClose, readOnly }) {
  const dispatch = useDispatch();
  const me = useSelector((s) => s.auth.user);
  const colors = useSelector((s) => s.meta.roleColors);
  const { modules } = useSelector((s) => s.meta.permissions);
  const loadings = useSelector((s) => s.roles.loadings);
  const [values, setValues] = useState(blank);
  const [error, setError] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (open) {
      setValues(role ? { name: role.name, description: role.description || '', color: role.color, permissions: role.permissions } : blank);
      setError(null);
    }
  }, [open, role]);

  const isNew = !role;
  const locked = role?.isLocked;
  const total = modules.reduce((n, m) => n + m.actions.length, 0);
  const granted = expandPermissions(values.permissions, modules).length;

  const set = (field, value) => setValues((v) => ({ ...v, [field]: value }));

  const save = async (e) => {
    e?.preventDefault();
    if (!values.name.trim() || values.name.trim().length < 2) {
      setError('Give the role a name (at least 2 characters)');
      return;
    }
    const body = { description: values.description, color: values.color };
    if (!locked) body.permissions = values.permissions;
    if (isNew || !role.isSystem) body.name = values.name.trim();

    const result = await dispatch(isNew ? createRoleAsyncThunk(body) : updateRoleAsyncThunk({ id: role.id, ...body }));
    if (result.error) {
      if (result.payload?.status === 409) setError(result.payload.message);
      return;
    }
    if (!isNew && me?.role?.id === role.id) dispatch(authenticateAsyncThunk()); // my own permissions changed
    onClose();
  };

  const remove = async () => {
    const result = await dispatch(deleteRoleAsyncThunk(role.id));
    if (!result.error) {
      setConfirmDelete(false);
      onClose();
    }
  };

  const title = isNew ? 'New role' : readOnly ? role.name : `Edit ${role.name}`;

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        width="max-w-3xl"
        title={title}
        description={isNew ? 'Define a reusable set of permissions for a type of team member.' : role.description}
        footer={
          readOnly ? (
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          ) : (
            <>
              {!isNew && !role.isSystem && (
                <Button
                  variant="danger-ghost"
                  icon={Trash2}
                  className="mr-auto"
                  onClick={() => setConfirmDelete(true)}
                  disabled={role.userCount > 0}
                  title={role.userCount > 0 ? 'Move its members to another role first' : undefined}
                >
                  Delete role
                </Button>
              )}
              <Button variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button onClick={save} loading={loadings.createRole || loadings.updateRole}>
                {isNew ? 'Create role' : 'Save changes'}
              </Button>
            </>
          )
        }
      >
        <form onSubmit={save} className="space-y-6" noValidate>
          {!isNew && (
            <div className="flex flex-wrap gap-2">
              {role.isSystem ? <Badge tone="info">Built-in role</Badge> : <Badge tone="accent">Custom role</Badge>}
              {locked && (
                <Badge tone="neutral">
                  <Lock className="size-3" /> Permissions locked
                </Badge>
              )}
              <Badge tone="neutral">{role.userCount} member{role.userCount === 1 ? '' : 's'}</Badge>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
            <Field label="Role name" required error={error} hint={role?.isSystem ? 'Built-in roles keep their name.' : undefined}>
              <Input
                value={values.name}
                onChange={(e) => {
                  set('name', e.target.value);
                  setError(null);
                }}
                disabled={readOnly || role?.isSystem}
                placeholder="e.g. Field Technician"
                data-autofocus={isNew || undefined}
              />
            </Field>
            <Field label="Color">
              <div className="flex h-10 items-center gap-1.5" role="radiogroup" aria-label="Role color">
                {colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={values.color === c}
                    aria-label={c === 'coral' ? 'aqua' : c}
                    disabled={readOnly}
                    onClick={() => set('color', c)}
                    className={cn(
                      'flex size-7 cursor-pointer items-center justify-center rounded-full transition-transform hover:scale-110 disabled:cursor-default',
                      roleColor(c).dot,
                      values.color === c && 'ring-2 ring-navy-900 ring-offset-2'
                    )}
                  >
                    {values.color === c && <Check className="size-3.5 text-white" strokeWidth={3} />}
                  </button>
                ))}
              </div>
            </Field>
          </div>

          <Field label="Description" optional hint="Shown when assigning roles, so people pick the right one.">
            <Textarea value={values.description} onChange={(e) => set('description', e.target.value)} disabled={readOnly} rows={2} maxLength={255} placeholder="What does someone with this role do?" />
          </Field>

          <div>
            <div className="mb-2.5 flex items-end justify-between gap-3">
              <div>
                <h3 className="font-sans text-[13.5px] font-semibold">Permissions</h3>
                <p className="text-xs text-muted">Turning on any action also grants View for that module.</p>
              </div>
              <span className="text-xs font-medium text-muted tabular">
                {granted} / {total} enabled
              </span>
            </div>
            <PermissionMatrix value={values.permissions} onChange={readOnly ? undefined : (p) => set('permissions', p)} locked={locked} />
          </div>
        </form>
      </Drawer>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete the ${role?.name} role?`}
        description="This can't be undone. No users currently have this role."
        confirmLabel="Delete role"
        loading={loadings.deleteRole}
        onConfirm={remove}
      />
    </>
  );
}
