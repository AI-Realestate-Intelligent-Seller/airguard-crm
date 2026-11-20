import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Eye, KeyRound, MonitorX, Pencil, Power, PowerOff, ShieldCheck, ShieldOff, Trash2 } from 'lucide-react';
import { ConfirmDialog, DropdownItem, DropdownSeparator } from '@/components/ui';
import { deleteUserAsyncThunk, resetUserTwoFactorAsyncThunk, revokeUserSessionsAsyncThunk, setUserStatusAsyncThunk } from '@/redux/pagesSlices/userSlice';
import { getRolesAsyncThunk } from '@/redux/pagesSlices/roleSlice';
import EditUserDrawer from './EditUserDrawer';
import ChangeRoleDialog from './ChangeRoleDialog';
import ResetPasswordDialog from './ResetPasswordDialog';
import { userAccess } from './userAccess';

/**
 * One place for every per-user action. Render `dialogs` once and call
 * open('edit' | 'role' | 'password' | 'status' | 'sessions' | 'delete', user).
 */
export function useUserActions({ onDeleted, onChanged } = {}) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const me = useSelector((s) => s.auth.user);
  const loadings = useSelector((s) => s.users.loadings);
  const [state, setState] = useState({ action: null, user: null });

  const open = useCallback((action, user) => setState({ action, user }), []);
  const close = useCallback(() => setState((s) => ({ ...s, action: null })), []);
  const { action, user } = state;

  const run = async (thunk, after) => {
    const result = await dispatch(thunk);
    if (!result.error) {
      close();
      after?.();
      onChanged?.();
    }
  };

  /** Menu entries for a user, filtered by what `me` is allowed to do. */
  const menuItems = (target, { includeView = true } = {}) => {
    const access = userAccess(me, target);
    const items = [];
    if (includeView) items.push(<DropdownItem key="view" icon={Eye} onSelect={() => navigate(`/users/${target.id}`)}>View profile</DropdownItem>);
    if (access.edit) items.push(<DropdownItem key="edit" icon={Pencil} onSelect={() => open('edit', target)}>Edit profile</DropdownItem>);
    if (access.changeRole) items.push(<DropdownItem key="role" icon={ShieldCheck} onSelect={() => open('role', target)}>Change role</DropdownItem>);
    if (access.resetPassword) items.push(<DropdownItem key="pw" icon={KeyRound} onSelect={() => open('password', target)}>Reset password</DropdownItem>);
    if (access.resetPassword && (target.totpEnabled || target.emailTwoFactorEnabled))
      items.push(<DropdownItem key="2fa" icon={ShieldOff} onSelect={() => open('2fa', target)}>Reset two-step verification</DropdownItem>);
    if (access.revokeSessions) items.push(<DropdownItem key="sessions" icon={MonitorX} onSelect={() => open('sessions', target)}>Sign out all sessions</DropdownItem>);
    if (access.toggleStatus || access.delete) items.push(<DropdownSeparator key="sep" />);
    if (access.toggleStatus)
      items.push(
        <DropdownItem key="status" icon={target.isActive ? PowerOff : Power} danger={target.isActive} onSelect={() => open('status', target)}>
          {target.isActive ? 'Deactivate' : 'Activate'}
        </DropdownItem>
      );
    if (access.delete) items.push(<DropdownItem key="delete" icon={Trash2} danger onSelect={() => open('delete', target)}>Delete user</DropdownItem>);
    if (items.length && items[0].key === 'sep') items.shift();
    return items;
  };

  const dialogs = user && (
    <>
      <EditUserDrawer user={user} open={action === 'edit'} onClose={close} onSaved={onChanged} />
      {action === 'role' && <RoleDialogLoader user={user} onClose={close} onSaved={onChanged} />}
      <ResetPasswordDialog user={user} open={action === 'password'} onClose={close} onSaved={onChanged} />
      <ConfirmDialog
        open={action === 'status'}
        onClose={close}
        tone={user.isActive ? 'danger' : 'primary'}
        title={user.isActive ? `Deactivate ${user.fullName}?` : `Activate ${user.fullName}?`}
        description={
          user.isActive
            ? 'They will be signed out immediately and won’t be able to sign in until reactivated. Their data and history are kept.'
            : 'They will be able to sign in again with their existing password.'
        }
        confirmLabel={user.isActive ? 'Deactivate' : 'Activate'}
        loading={loadings.setUserStatus}
        onConfirm={() => run(setUserStatusAsyncThunk({ id: user.id, isActive: !user.isActive }))}
      />
      <ConfirmDialog
        open={action === '2fa'}
        onClose={close}
        tone="primary"
        title={`Reset two-step verification for ${user.fullName}?`}
        description="Use this when they've lost their phone or can't get codes. Their authenticator app and email codes are turned off, so they can sign in with just their password and set it up again."
        confirmLabel="Turn off two-step verification"
        loading={loadings.resetUserTwoFactor}
        onConfirm={() => run(resetUserTwoFactorAsyncThunk(user.id))}
      />
      <ConfirmDialog
        open={action === 'sessions'}
        onClose={close}
        tone="primary"
        title="Sign out of all sessions?"
        description={`${user.fullName} will be signed out on every device within a few minutes and must sign in again.`}
        confirmLabel="Sign out everywhere"
        loading={loadings.revokeUserSessions}
        onConfirm={() => run(revokeUserSessionsAsyncThunk(user.id))}
      />
      <ConfirmDialog
        open={action === 'delete'}
        onClose={close}
        title={`Delete ${user.fullName}?`}
        description="This permanently removes the account. Their activity stays in the audit log. Consider deactivating instead if they may return."
        confirmLabel="Delete permanently"
        confirmText={user.email}
        loading={loadings.deleteUser}
        onConfirm={() => run(deleteUserAsyncThunk(user.id), () => onDeleted?.(user))}
      />
    </>
  );

  return { open, close, dialogs, menuItems, access: (target) => userAccess(me, target) };
}

/** Make sure roles are loaded before showing the role picker. */
function RoleDialogLoader({ user, onClose, onSaved }) {
  const dispatch = useDispatch();
  useEffect(() => {
    dispatch(getRolesAsyncThunk()); // no-op when already loaded
  }, [dispatch]);
  return <ChangeRoleDialog user={user} open onClose={onClose} onSaved={onSaved} />;
}
