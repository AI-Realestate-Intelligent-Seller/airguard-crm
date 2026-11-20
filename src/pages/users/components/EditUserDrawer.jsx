import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Button, Drawer } from '@/components/ui';
import { updateUserAsyncThunk } from '@/redux/pagesSlices/userSlice';
import { validate } from '@/utils/validation';
import UserFormFields, { profileRules } from './UserFormFields';

const pickProfile = (u) => ({
  firstName: u?.firstName ?? '',
  lastName: u?.lastName ?? '',
  email: u?.email ?? '',
  phone: u?.phone ?? '',
  jobTitle: u?.jobTitle ?? '',
  department: u?.department ?? '',
});

export default function EditUserDrawer({ user, open, onClose, onSaved }) {
  const dispatch = useDispatch();
  const saving = useSelector((s) => s.users.loadings.updateUser);
  const [values, setValues] = useState(pickProfile(user));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      setValues(pickProfile(user));
      setErrors({});
    }
  }, [open, user]);

  const initial = pickProfile(user);
  const changed = Object.keys(values).filter((k) => (values[k] || '') !== (initial[k] || ''));

  const onChange = (field, value) => {
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: null }));
  };

  const submit = async (e) => {
    e?.preventDefault();
    const found = validate(profileRules, values);
    setErrors(found);
    if (Object.keys(found).length) return;
    const body = Object.fromEntries(changed.map((k) => [k, values[k]]));
    const result = await dispatch(updateUserAsyncThunk({ id: user.id, ...body }));
    if (!result.error) {
      onSaved?.();
      onClose();
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Edit profile"
      description={`Update ${user?.fullName}'s contact and work details.`}
      footer={
        <>
          <span className="mr-auto text-xs text-muted">{changed.length ? `${changed.length} unsaved change${changed.length > 1 ? 's' : ''}` : 'No changes'}</span>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving} disabled={!changed.length}>
            Save changes
          </Button>
        </>
      }
    >
      <form onSubmit={submit} noValidate>
        <UserFormFields values={values} errors={errors} onChange={onChange} autoFocus />
        <button type="submit" hidden />
      </form>
    </Drawer>
  );
}
