import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Copy, Pencil, UserPlus } from 'lucide-react';
import { Avatar, Button, Field, Modal, ModalBody, ModalFooter, PasswordInput, RoleBadge, Stepper, Switch, CopyButton } from '@/components/ui';
import RoleOptionCard from '@/components/roles/RoleOptionCard';
import PermissionMatrix from '@/components/roles/PermissionMatrix';
import { createUserAsyncThunk } from '@/redux/pagesSlices/userSlice';
import { generatePassword, passwordError } from '@/utils/password';
import { validate } from '@/utils/validation';
import UserFormFields, { profileRules } from './UserFormFields';
import { assignableRole } from './userAccess';

const STEPS = [
  { label: 'Profile', description: 'Who they are' },
  { label: 'Role', description: 'What they can do' },
  { label: 'Access', description: 'How they sign in' },
  { label: 'Review', description: 'Confirm & create' },
];

const blank = () => ({
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  jobTitle: '',
  department: '',
  roleId: null,
  password: generatePassword(),
  isActive: true,
});

export default function AddUserWizard({ open, onClose, onCreated }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const me = useSelector((s) => s.auth.user);
  const roles = useSelector((s) => s.roles.list);
  const saving = useSelector((s) => s.users.loadings.createUser);

  const [step, setStep] = useState(0);
  const [values, setValues] = useState(blank);
  const [errors, setErrors] = useState({});
  const [created, setCreated] = useState(null);
  const [showMatrix, setShowMatrix] = useState(false);

  useEffect(() => {
    if (open) {
      setStep(0);
      setValues(blank());
      setErrors({});
      setCreated(null);
      setShowMatrix(false);
    }
  }, [open]);

  const role = roles.find((r) => r.id === values.roleId);
  const assignable = useMemo(() => roles.filter((r) => assignableRole(me, r)), [roles, me]);

  const onChange = (field, value) => {
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: null }));
  };

  const stepRules = [profileRules, { roleId: (v) => (!v ? 'Choose a role to continue' : null) }, { password: passwordError }, {}];

  const next = () => {
    const found = validate(stepRules[step], values);
    setErrors(found);
    if (!Object.keys(found).length) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const submit = async () => {
    const result = await dispatch(createUserAsyncThunk(values));
    if (result.error) {
      if (result.payload?.status === 409) {
        setErrors({ email: 'A user with this email already exists' });
        setStep(0);
      }
      return;
    }
    setCreated(result.payload);
    onCreated?.(result.payload);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && e.target.tagName === 'INPUT' && !created) {
      e.preventDefault();
      if (step < STEPS.length - 1) next();
      else submit();
    }
  };

  if (created) {
    const credentials = `CRM sign-in for ${created.fullName}\nEmail: ${created.email}\nPassword: ${values.password}`;
    return (
      <Modal open={open} onClose={onClose} size="md" hideClose>
        <ModalBody className="pt-8 text-center">
          <div className="mx-auto mb-4 flex size-14 animate-scale-in items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="size-7" />
          </div>
          <h2 className="text-xl font-semibold">{created.fullName} is all set</h2>
          <p className="mt-1 text-[13.5px] text-muted">
            Account created as <RoleBadge role={created.role} size="sm" className="align-middle" />
            {!created.isActive && ' (inactive)'}
          </p>
          <div className="mt-6 rounded-xl border border-line bg-surface-muted p-4 text-left">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-semibold tracking-wider text-subtle uppercase">Sign-in details</p>
              <Button size="xs" variant="ghost" icon={Copy} onClick={() => navigator.clipboard?.writeText(credentials)}>
                Copy all
              </Button>
            </div>
            {[
              ['Email', created.email],
              ['Password', values.password],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-3 border-t border-line py-2 first:border-0 first:pt-0">
                <span className="text-xs text-muted">{label}</span>
                <span className="flex min-w-0 items-center gap-1">
                  <span className="truncate font-mono text-[13px] text-ink">{value}</span>
                  <CopyButton value={value} label={`Copy ${label.toLowerCase()}`} size="xs" />
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">Share these securely. The password won’t be shown again.</p>
        </ModalBody>
        <ModalFooter className="justify-between">
          <Button variant="ghost" icon={UserPlus} onClick={() => { setCreated(null); setValues(blank()); setStep(0); }}>
            Add another
          </Button>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Done
            </Button>
            <Button onClick={() => { onClose(); navigate(`/users/${created.id}`); }}>View profile</Button>
          </div>
        </ModalFooter>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} size="lg" icon={UserPlus} title="Add team member" description="Create a CRM account and decide what they can access.">
      <div onKeyDown={onKeyDown}>
        <div className="border-y border-line bg-surface-muted px-6 py-3.5">
          <Stepper steps={STEPS} current={step} onStepClick={setStep} />
        </div>

        <ModalBody className="min-h-[340px] pt-5">
          <div key={step} className="animate-slide-up">
            {step === 0 && <UserFormFields values={values} errors={errors} onChange={onChange} autoFocus />}

            {step === 1 && (
              <div className="space-y-4">
                <div role="radiogroup" aria-label="Role" className="grid gap-2.5 sm:grid-cols-2">
                  {assignable.map((r) => (
                    <RoleOptionCard key={r.id} role={r} selected={values.roleId === r.id} onSelect={(x) => onChange('roleId', x.id)} />
                  ))}
                </div>
                {errors.roleId && <p className="text-xs font-medium text-danger-700">{errors.roleId}</p>}
                {role && (
                  <div>
                    <button type="button" onClick={() => setShowMatrix((s) => !s)} className="cursor-pointer text-[13px] font-medium text-navy-700 underline-offset-4 hover:underline">
                      {showMatrix ? 'Hide' : 'Preview'} all {role.name} permissions
                    </button>
                    {showMatrix && (
                      <div className="mt-3 animate-fade-in">
                        <PermissionMatrix value={role.permissions} locked={role.isLocked} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="max-w-md space-y-6">
                <Field label="Temporary password" required error={errors.password} hint="A strong password was generated for you. You can also type your own.">
                  <PasswordInput value={values.password} onChange={(v) => onChange('password', v)} generator meter data-autofocus />
                </Field>
                <div className="rounded-xl border border-line p-4">
                  <Switch
                    checked={values.isActive}
                    onChange={(v) => onChange('isActive', v)}
                    label="Allow sign-in immediately"
                    description="Turn off to prepare the account now and activate it later."
                  />
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3">
                <ReviewRow title="Profile" onEdit={() => setStep(0)}>
                  <div className="flex items-center gap-3">
                    <Avatar user={values} size="lg" />
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{[values.firstName, values.lastName].filter(Boolean).join(' ')}</p>
                      <p className="truncate text-[13px] text-muted">{values.email}</p>
                      <p className="text-xs text-subtle">{[values.jobTitle, values.department, values.phone].filter(Boolean).join(' · ') || 'No extra details'}</p>
                    </div>
                  </div>
                </ReviewRow>
                <ReviewRow title="Role" onEdit={() => setStep(1)}>
                  <div className="flex flex-wrap items-center gap-2">
                    <RoleBadge role={role} />
                    <span className="text-[13px] text-muted">{role?.description}</span>
                  </div>
                </ReviewRow>
                <ReviewRow title="Access" onEdit={() => setStep(2)}>
                  <p className="text-[13px] text-navy-700">
                    {values.isActive ? 'Can sign in right away' : 'Created inactive (cannot sign in yet)'} · password set
                  </p>
                </ReviewRow>
              </div>
            )}
          </div>
        </ModalBody>

        <ModalFooter className="justify-between">
          <span className="text-xs text-muted">
            Step {step + 1} of {STEPS.length}
          </span>
          <div className="flex gap-2">
            {step > 0 ? (
              <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
            ) : (
              <Button variant="secondary" onClick={onClose}>
                Cancel
              </Button>
            )}
            {step < STEPS.length - 1 ? (
              <Button iconRight={ArrowRight} onClick={next}>
                Continue
              </Button>
            ) : (
              <Button variant="accent" icon={UserPlus} onClick={submit} loading={saving}>
                Create user
              </Button>
            )}
          </div>
        </ModalFooter>
      </div>
    </Modal>
  );
}

function ReviewRow({ title, onEdit, children }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-line p-4">
      <div className="min-w-0 flex-1">
        <p className="mb-2 text-[11.5px] font-semibold tracking-wider text-subtle uppercase">{title}</p>
        {children}
      </div>
      <Button size="xs" variant="ghost" icon={Pencil} onClick={onEdit}>
        Edit
      </Button>
    </div>
  );
}
