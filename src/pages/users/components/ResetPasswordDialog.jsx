import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { KeyRound } from 'lucide-react';
import { Button, Field, Modal, ModalBody, ModalFooter, PasswordInput } from '@/components/ui';
import { resetUserPasswordAsyncThunk } from '@/redux/pagesSlices/userSlice';
import { generatePassword, passwordError } from '@/utils/password';

export default function ResetPasswordDialog({ user, open, onClose, onSaved }) {
  const dispatch = useDispatch();
  const saving = useSelector((s) => s.users.loadings.resetUserPassword);
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open) {
      setPassword(generatePassword());
      setError(null);
    }
  }, [open]);

  const submit = async (e) => {
    e?.preventDefault();
    const err = passwordError(password);
    setError(err);
    if (err) return;
    const result = await dispatch(resetUserPasswordAsyncThunk({ id: user.id, password }));
    if (!result.error) {
      onSaved?.();
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={onClose} icon={KeyRound} title="Reset password" description={`Set a new password for ${user?.fullName}. They'll be signed out everywhere.`}>
      <form onSubmit={submit} noValidate>
        <ModalBody>
          <Field label="New password" error={error} hint="Copy it now and share it securely. You won't be able to see it again.">
            <PasswordInput
              value={password}
              onChange={(v) => {
                setPassword(v);
                setError(null);
              }}
              generator
              meter
              data-autofocus
            />
          </Field>
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Reset password
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
