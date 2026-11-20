import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import Modal from '@/components/ui/Modal';
import Input, { Select } from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { createUserAsyncThunk, updateUserAsyncThunk } from '@/redux/pagesSlices/userSlice';

const ROLES = ['admin', 'manager', 'agent'];
const empty = { firstName: '', lastName: '', email: '', phone: '', role: 'agent', password: '' };

/** Create (user = null) or edit an existing user. */
export default function UserFormModal({ open, user, onClose, onSaved }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState(empty);
  const saving = useSelector((s) => s.users.loadings.createUser || s.users.loadings.updateUser);

  useEffect(() => {
    if (open) setForm(user ? { ...empty, ...user, lastName: user.lastName ?? '', phone: user.phone ?? '', password: '' } : empty);
  }, [open, user]);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    const body = {
      firstName: form.firstName,
      lastName: form.lastName || null,
      email: form.email,
      phone: form.phone || null,
      role: form.role,
      ...(form.password && { password: form.password }),
    };
    const action = user ? updateUserAsyncThunk({ id: user.id, ...body }) : createUserAsyncThunk(body);
    const result = await dispatch(action);
    if (!result.error) {
      onSaved?.();
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={user ? 'Edit user' : 'Add user'}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="First name" name="firstName" required value={form.firstName} onChange={onChange} />
          <Input label="Last name" name="lastName" value={form.lastName} onChange={onChange} />
        </div>
        <Input label="Email" name="email" type="email" required value={form.email} onChange={onChange} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Phone" name="phone" value={form.phone} onChange={onChange} />
          <Select label="Role" name="role" value={form.role} onChange={onChange}>
            {ROLES.map((r) => (
              <option key={r} value={r} className="capitalize">
                {r}
              </option>
            ))}
          </Select>
        </div>
        <Input
          label={user ? 'New password (leave blank to keep)' : 'Password'}
          name="password"
          type="password"
          autoComplete="new-password"
          required={!user}
          minLength={8}
          value={form.password}
          onChange={onChange}
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {user ? 'Save changes' : 'Create user'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
