import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, AtSign, CheckCircle2, Mail, Smartphone } from 'lucide-react';
import { loginAsyncThunk, verifyLoginAsyncThunk } from '@/redux/pagesSlices/authSlice';
import { Button, CodeInput, Field, Input, PasswordInput } from '@/components/ui';
import { ApiRequests } from '@/service/ApiRequests';
import { getErrorMessage } from '@/helpers/apiError';
import AuthShell, { FormAlert, StepIcon } from './AuthShell';

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  // back from "Forgot password": prefill the email and confirm the change
  const [form, setForm] = useState({ email: location.state?.email || '', password: '' });
  const passwordReset = !!location.state?.passwordReset;
  const loading = useSelector((s) => s.auth.loadings.login);
  const error = useSelector((s) => s.auth.errors.login);

  const [challenge, setChallenge] = useState(null); // 2FA step: { challengeToken, method, methods, emailHint }
  const goIn = () => navigate(location.state?.from?.pathname || '/dashboard', { replace: true });

  const onSubmit = async (e) => {
    e.preventDefault();
    const result = await dispatch(loginAsyncThunk(form));
    if (!loginAsyncThunk.fulfilled.match(result)) return;
    if (result.payload.twoFactor) setChallenge(result.payload.twoFactor);
    else goIn();
  };

  return (
    <AuthShell>
      {challenge ? (
        <TwoFactorStep challenge={challenge} setChallenge={setChallenge} onBack={() => setChallenge(null)} onDone={goIn} />
      ) : (
        <>
          <h2 className="text-[28px] font-semibold">Welcome back</h2>
          <p className="mt-1 text-[13.5px] text-muted">Sign in to your AirGuard CRM account.</p>

          <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
            {passwordReset && !error && (
              <div role="status" className="flex animate-scale-in items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-[13px] text-emerald-900">
                <CheckCircle2 className="mt-px size-4 shrink-0 text-emerald-600" />
                Your password was updated. Sign in with your new password.
              </div>
            )}
            {error && <FormAlert>{error}</FormAlert>}
            <Field label="Email">
              <Input
                name="email"
                type="email"
                icon={AtSign}
                autoComplete="email"
                autoFocus={!form.email}
                required
                placeholder="you@airguardhealth.com"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="h-11"
              />
            </Field>
            <Field label="Password">
              <PasswordInput name="password" autoComplete="current-password" autoFocus={!!form.email} required value={form.password} onChange={(v) => setForm((f) => ({ ...f, password: v }))} className="h-11" />
            </Field>
            <div className="-mt-3 flex justify-end">
              <Link to="/forgot-password" state={{ email: form.email }} className="text-[13px] font-medium text-brand-600 hover:text-brand-700 hover:underline">
                Forgot password?
              </Link>
            </div>
            <Button type="submit" size="lg" loading={loading} iconRight={ArrowRight} className="w-full" disabled={!form.email || !form.password}>
              Sign in
            </Button>
          </form>
          <p className="mt-8 text-center text-xs text-muted">Can't get into your email? Ask your administrator to reset your password.</p>
        </>
      )}
    </AuthShell>
  );
}

/** Second step: code from the authenticator app (preferred) or from email. */
function TwoFactorStep({ challenge, setChallenge, onBack, onDone }) {
  const dispatch = useDispatch();
  const verifying = useSelector((s) => s.auth.loadings.verifyLogin);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(challenge.method === 'email' ? challenge.email?.resendAfterSeconds || 30 : 0);
  const { method, methods } = challenge;
  const isApp = method === 'totp';

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const submit = async (value = code) => {
    if (value.length !== 6) return setError('Enter the 6-digit code');
    setError('');
    const result = await dispatch(verifyLoginAsyncThunk({ challengeToken: challenge.challengeToken, method, code: value }));
    if (verifyLoginAsyncThunk.fulfilled.match(result)) onDone();
    else {
      setError(result.payload?.message || 'That code did not work');
      setCode('');
      if (result.payload?.status === 401 && /expired\. Please sign in/.test(result.payload?.message || '')) setTimeout(onBack, 1500);
    }
    return undefined;
  };

  const sendEmail = async () => {
    setSending(true);
    setError('');
    try {
      const { data } = await ApiRequests.sendLoginCode(challenge.challengeToken);
      setChallenge({ ...challenge, method: 'email', email: data });
      setCode('');
      setCooldown(data.resendAfterSeconds || 30);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const Icon = isApp ? Smartphone : Mail;
  return (
    <div className="animate-slide-up">
      <StepIcon icon={Icon} />
      <h2 className="mt-5 text-[26px] font-semibold">Two-step verification</h2>
      <p className="mt-1 text-[13.5px] text-muted">
        {isApp ? 'Enter the 6-digit code from your authenticator app.' : <>We sent a 6-digit code to <span className="font-semibold text-ink">{challenge.email?.sentTo || challenge.emailHint}</span>.</>}
      </p>

      <form
        className="mt-7 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        noValidate
      >
        {error && <FormAlert>{error}</FormAlert>}
        <CodeInput key={method} value={code} onChange={setCode} onComplete={submit} disabled={verifying} error={!!error} autoFocus />
        <Button type="submit" size="lg" loading={verifying} iconRight={ArrowRight} className="w-full" disabled={code.length !== 6}>
          Verify and continue
        </Button>
      </form>

      <div className="mt-6 space-y-2 text-center text-[13px]">
        {method === 'email' && (
          <button type="button" disabled={cooldown > 0 || sending} onClick={sendEmail} className="cursor-pointer font-medium text-navy-700 hover:text-ink hover:underline disabled:cursor-default disabled:text-subtle disabled:no-underline">
            {sending ? 'Sending…' : cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </button>
        )}
        {isApp && methods.includes('email') && (
          <button type="button" disabled={sending} onClick={sendEmail} className="block w-full cursor-pointer font-medium text-navy-700 hover:text-ink hover:underline">
            {sending ? 'Sending a code…' : 'Use a code sent to my email instead'}
          </button>
        )}
        {!isApp && methods.includes('totp') && (
          <button type="button" onClick={() => { setChallenge({ ...challenge, method: 'totp' }); setCode(''); setError(''); }} className="block w-full cursor-pointer font-medium text-navy-700 hover:text-ink hover:underline">
            Use my authenticator app instead
          </button>
        )}
        <button type="button" onClick={onBack} className="mx-auto mt-3 flex cursor-pointer items-center gap-1 text-xs text-muted hover:text-ink">
          <ArrowLeft className="size-3.5" /> Back to sign in
        </button>
      </div>
      <p className="mt-8 text-center text-xs text-muted">Lost access to your phone or email? Ask an administrator to reset two-step verification.</p>
    </div>
  );
}
