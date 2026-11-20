import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, KeyRound, Phone, ShieldCheck, UserRound } from 'lucide-react';
import { Button, Card, CardBody, CardFooter, CardHeader, Field, Input, PageHeader, PasswordInput, RoleBadge } from '@/components/ui';
import AvatarUploader from './AvatarUploader';
import TwoFactorCard from './TwoFactorCard';
import { changePasswordAsyncThunk, updateMeAsyncThunk } from '@/redux/pagesSlices/authSlice';
import { passwordError } from '@/utils/password';
import { formatDate } from '@/utils/format';

export default function ProfilePage() {
  const dispatch = useDispatch();
  const { user, loadings } = useSelector((s) => s.auth);
  const [profile, setProfile] = useState({ firstName: '', lastName: '', phone: '', jobTitle: '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (user) setProfile({ firstName: user.firstName || '', lastName: user.lastName || '', phone: user.phone || '', jobTitle: user.jobTitle || '' });
  }, [user]);

  const dirty = user && Object.keys(profile).some((k) => (profile[k] || '') !== (user[k] || ''));

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!profile.firstName.trim()) return setErrors({ firstName: 'First name is required' });
    setErrors({});
    await dispatch(updateMeAsyncThunk(profile));
  };

  const savePassword = async (e) => {
    e.preventDefault();
    const found = {
      ...(!pw.currentPassword && { currentPassword: 'Enter your current password' }),
      ...(passwordError(pw.newPassword) && { newPassword: passwordError(pw.newPassword) }),
    };
    setErrors(found);
    if (Object.keys(found).length) return;
    await dispatch(changePasswordAsyncThunk(pw));
  };

  if (!user) return null;
  const set = (field) => (e) => setProfile((p) => ({ ...p, [field]: e.target.value }));

  return (
    <div>
      <PageHeader breadcrumbs={[{ label: 'Account' }, { label: 'My profile' }]} title="My profile" description="Your personal details and sign-in security." />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card as="form" onSubmit={saveProfile} className="animate-slide-up" noValidate>
            <CardHeader title="Personal details" icon={UserRound} />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <Field label="First name" required error={errors.firstName}>
                <Input value={profile.firstName} onChange={set('firstName')} />
              </Field>
              <Field label="Last name">
                <Input value={profile.lastName} onChange={set('lastName')} />
              </Field>
              <Field label="Job title">
                <Input icon={Briefcase} value={profile.jobTitle} onChange={set('jobTitle')} />
              </Field>
              <Field label="Phone">
                <Input icon={Phone} value={profile.phone} onChange={set('phone')} />
              </Field>
              <Field label="Email" hint="Ask an administrator to change your sign-in email." className="sm:col-span-2">
                <Input value={user.email} disabled />
              </Field>
            </CardBody>
            <CardFooter>
              <Button type="submit" loading={loadings.updateMe} disabled={!dirty}>
                Save changes
              </Button>
            </CardFooter>
          </Card>

          <Card as="form" onSubmit={savePassword} className="animate-slide-up" noValidate>
            <CardHeader title="Password" description="Changing it signs you out on every device." icon={KeyRound} />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <Field label="Current password" error={errors.currentPassword}>
                <PasswordInput value={pw.currentPassword} onChange={(v) => setPw((p) => ({ ...p, currentPassword: v }))} autoComplete="current-password" />
              </Field>
              <Field label="New password" error={errors.newPassword}>
                <PasswordInput value={pw.newPassword} onChange={(v) => setPw((p) => ({ ...p, newPassword: v }))} meter autoComplete="new-password" />
              </Field>
            </CardBody>
            <CardFooter>
              <Button type="submit" loading={loadings.changePassword}>
                Update password
              </Button>
            </CardFooter>
          </Card>

          <TwoFactorCard user={user} />
        </div>

        <div className="space-y-6">
          <Card className="animate-slide-up p-6 text-center">
            <AvatarUploader user={user} />
            <h2 className="mt-3 text-lg font-semibold">{user.fullName}</h2>
            <p className="text-[13px] text-muted">{user.email}</p>
            <div className="mt-3 flex justify-center">
              <RoleBadge role={user.role} />
            </div>
            <p className="mt-4 text-xs text-subtle">Member since {formatDate(user.createdAt)}</p>
          </Card>
          <Link to="/profile/permissions" className="group flex animate-slide-up items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-pop">
            <span className="flex size-10 items-center justify-center rounded-xl bg-navy-900 text-white">
              <ShieldCheck className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-ink">My permissions</span>
              <span className="block text-xs text-muted">See everything your role can access</span>
            </span>
            <ArrowRight className="size-4 text-subtle transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
