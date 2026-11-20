import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, AtSign, CheckCircle2, KeyRound, LockKeyhole, MailCheck } from 'lucide-react';
import { Button, CodeInput, Field, Input, PasswordInput, Stepper } from '@/components/ui';
import { ApiRequests } from '@/service/ApiRequests';
import { getErrorMessage } from '@/helpers/apiError';
import { passwordError } from '@/utils/password';
import AuthShell, { FormAlert, StepIcon } from './AuthShell';

const STEPS = [{ label: 'Email' }, { label: 'Code' }, { label: 'New password' }];
const STEP_INDEX = { email: 0, code: 1, password: 2 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Forgot password: email → 6-digit code from the inbox → new password (must differ from the
 * current one). On success every session is signed out and the user goes back to sign in.
 */
export default function ForgotPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState(location.state?.email || '');
  const [resetToken, setResetToken] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [expiresIn, setExpiresIn] = useState(10);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const codeSent = (data) => {
    setCooldown(data?.resendAfterSeconds || 30);
    setExpiresIn(data?.expiresInMinutes || 10);
  };

  const restart = () => {
    setResetToken('');
    setStep('email');
  };

  return (
    <AuthShell>
      {step !== 'done' && <Stepper steps={STEPS} current={STEP_INDEX[step]} className="mb-8" />}
      {step === 'email' && (
        <EmailStep
          email={email}
          setEmail={setEmail}
          onSent={(data) => {
            codeSent(data);
            setStep('code');
          }}
        />
      )}
      {step === 'code' && (
        <CodeStep
          email={email}
          expiresIn={expiresIn}
          cooldown={cooldown}
          onResent={codeSent}
          onBack={restart}
          onVerified={(token) => {
            setResetToken(token);
            setStep('password');
          }}
        />
      )}
      {step === 'password' && <PasswordStep resetToken={resetToken} onRestart={restart} onDone={() => setStep('done')} />}
      {step === 'done' && (
        <div className="animate-slide-up">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
            <CheckCircle2 className="size-6" />
          </span>
          <h2 className="mt-5 text-[26px] font-semibold">Password updated</h2>
          <p className="mt-1 text-[13.5px] text-muted">You've been signed out on every device. Sign in with your new password to continue.</p>
          <Button size="lg" iconRight={ArrowRight} className="mt-7 w-full" onClick={() => navigate('/login', { replace: true, state: { email, passwordReset: true } })}>
            Back to sign in
          </Button>
        </div>
      )}
      {step !== 'done' && (
        <Link to="/login" state={{ email }} className="mx-auto mt-8 flex w-fit items-center gap-1 text-xs text-muted hover:text-ink">
          <ArrowLeft className="size-3.5" /> Back to sign in
        </Link>
      )}
    </AuthShell>
  );
}

function EmailStep({ email, setEmail, onSent }) {
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const value = email.trim();
    if (!EMAIL_RE.test(value)) return setFieldError('Enter a valid email address');
    setFieldError('');
    setError('');
    setSending(true);
    try {
      const { data } = await ApiRequests.forgotPassword(value);
      setEmail(value);
      onSent(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
    return undefined;
  };

  return (
    <div className="animate-slide-up">
      <StepIcon icon={KeyRound} />
      <h2 className="mt-5 text-[26px] font-semibold">Forgot your password?</h2>
      <p className="mt-1 text-[13.5px] text-muted">Enter your work email and we'll send you a 6-digit code to reset it.</p>
      <form onSubmit={submit} className="mt-7 space-y-5" noValidate>
        {error && <FormAlert>{error}</FormAlert>}
        <Field label="Email" error={fieldError}>
          <Input
            name="email"
            type="email"
            icon={AtSign}
            autoComplete="email"
            autoFocus
            placeholder="you@airguardhealth.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11"
          />
        </Field>
        <Button type="submit" size="lg" loading={sending} iconRight={ArrowRight} className="w-full" disabled={!email.trim()}>
          Send code
        </Button>
      </form>
    </div>
  );
}

function CodeStep({ email, expiresIn, cooldown, onResent, onBack, onVerified }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [sending, setSending] = useState(false);

  const verify = async (value = code) => {
    if (value.length !== 6) return setError('Enter the 6-digit code');
    setError('');
    setVerifying(true);
    try {
      const { data } = await ApiRequests.verifyResetCode({ email, code: value });
      onVerified(data.resetToken);
    } catch (err) {
      setError(getErrorMessage(err));
      setCode('');
    } finally {
      setVerifying(false);
    }
    return undefined;
  };

  const resend = async () => {
    setSending(true);
    setError('');
    try {
      const { data } = await ApiRequests.forgotPassword(email);
      setCode('');
      onResent(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="animate-slide-up">
      <StepIcon icon={MailCheck} />
      <h2 className="mt-5 text-[26px] font-semibold">Check your email</h2>
      <p className="mt-1 text-[13.5px] text-muted">
        If <span className="font-semibold break-all text-ink">{email}</span> has an AirGuard CRM account, we sent it a 6-digit code. It expires in {expiresIn} minutes.
      </p>
      <form
        className="mt-7 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          verify();
        }}
        noValidate
      >
        {error && <FormAlert>{error}</FormAlert>}
        <CodeInput value={code} onChange={setCode} onComplete={verify} disabled={verifying} error={!!error} autoFocus />
        <Button type="submit" size="lg" loading={verifying} iconRight={ArrowRight} className="w-full" disabled={code.length !== 6}>
          Verify code
        </Button>
      </form>
      <div className="mt-6 space-y-2 text-center text-[13px]">
        <button
          type="button"
          disabled={cooldown > 0 || sending}
          onClick={resend}
          className="cursor-pointer font-medium text-navy-700 hover:text-ink hover:underline disabled:cursor-default disabled:text-subtle disabled:no-underline"
        >
          {sending ? 'Sending…' : cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
        </button>
        <button type="button" onClick={onBack} className="block w-full cursor-pointer font-medium text-navy-700 hover:text-ink hover:underline">
          Use a different email
        </button>
      </div>
      <p className="mt-6 text-center text-xs text-muted">No email? Check your spam folder, or ask your administrator to reset your password.</p>
    </div>
  );
}

function PasswordStep({ resetToken, onRestart, onDone }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null); // { message, expired }
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const next = { password: passwordError(password), confirm: !confirm ? 'Confirm your new password' : confirm !== password ? "Passwords don't match" : null };
    setErrors(next);
    if (next.password || next.confirm) return undefined;
    setError(null);
    setSaving(true);
    try {
      await ApiRequests.resetPassword({ resetToken, password });
      onDone();
    } catch (err) {
      const status = err?.response?.status;
      // 400 = rules / same as current password → show it on the field; 401 = reset session expired
      if (status === 400) setErrors({ password: getErrorMessage(err) });
      else setError({ message: getErrorMessage(err), expired: status === 401 });
    } finally {
      setSaving(false);
    }
    return undefined;
  };

  return (
    <div className="animate-slide-up">
      <StepIcon icon={LockKeyhole} />
      <h2 className="mt-5 text-[26px] font-semibold">Choose a new password</h2>
      <p className="mt-1 text-[13.5px] text-muted">Use at least 8 characters with a letter and a number. It can't be the same as your current password.</p>
      <form onSubmit={submit} className="mt-7 space-y-5" noValidate>
        {error && (
          <FormAlert>
            {error.message}
            {error.expired && (
              <button type="button" onClick={onRestart} className="mt-1 block cursor-pointer font-semibold underline underline-offset-2">
                Request a new code
              </button>
            )}
          </FormAlert>
        )}
        <Field label="New password" error={errors.password}>
          <PasswordInput name="new-password" autoComplete="new-password" autoFocus meter value={password} onChange={setPassword} className="h-11" />
        </Field>
        <Field label="Confirm new password" error={errors.confirm}>
          <PasswordInput name="confirm-password" autoComplete="new-password" value={confirm} onChange={setConfirm} className="h-11" />
        </Field>
        <Button type="submit" size="lg" loading={saving} iconRight={ArrowRight} className="w-full" disabled={!password || !confirm}>
          Update password
        </Button>
      </form>
    </div>
  );
}
