import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CheckCircle2, KeyRound, Mail, ShieldCheck, Smartphone } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, CodeInput, CopyButton, Field, Modal, ModalBody, ModalFooter, PasswordInput, Skeleton, Switch } from '@/components/ui';
import { confirmEmailTwoFactorAsyncThunk, confirmTotpAsyncThunk, disableTwoFactorAsyncThunk } from '@/redux/pagesSlices/authSlice';
import { ApiRequests } from '@/service/ApiRequests';
import { getErrorMessage } from '@/helpers/apiError';

/** Scan QR → enter first code. */
function TotpSetupModal({ open, onClose }) {
  const dispatch = useDispatch();
  const confirming = useSelector((s) => s.auth.loadings.confirmTotp);
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSetup(null);
    setCode('');
    setError('');
    setShowKey(false);
    ApiRequests.startTotpSetup()
      .then(({ data }) => setSetup(data))
      .catch((err) => setError(getErrorMessage(err)));
  }, [open]);

  const confirm = async (value = code) => {
    if (value.length !== 6) return setError('Enter the 6-digit code from the app');
    const r = await dispatch(confirmTotpAsyncThunk(value));
    if (r.error) {
      setError(r.payload?.message);
      setCode('');
    } else onClose();
    return undefined;
  };

  const key = setup?.secret?.replace(/(.{4})/g, '$1 ').trim();
  return (
    <Modal open={open} onClose={onClose} icon={Smartphone} title="Set up an authenticator app" description="Google Authenticator, Microsoft Authenticator, 1Password, Authy and similar apps all work.">
      <ModalBody className="space-y-5">
        <ol className="space-y-4 text-[13.5px] text-navy-800">
          <li className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white">1</span>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">Scan this QR code with the app</p>
              <div className="mt-3 flex flex-col items-center gap-3 rounded-xl border border-line bg-surface-muted p-4 sm:flex-row sm:items-start">
                {setup ? <img src={setup.qrCode} alt="QR code for your authenticator app" className="size-40 rounded-lg bg-white p-1 ring-1 ring-line" /> : <Skeleton className="size-40" />}
                <div className="min-w-0 text-xs text-muted">
                  <p>Can't scan it? Enter this key in the app instead:</p>
                  {showKey && key ? (
                    <div className="mt-2 flex items-center gap-1">
                      <code className="rounded bg-white px-2 py-1 font-mono text-[12px] break-all text-ink ring-1 ring-line">{key}</code>
                      <CopyButton value={setup.secret} label="Copy key" />
                    </div>
                  ) : (
                    <button type="button" className="mt-2 cursor-pointer font-medium text-navy-700 hover:underline" onClick={() => setShowKey(true)} disabled={!setup}>
                      Show setup key
                    </button>
                  )}
                </div>
              </div>
            </div>
          </li>
          <li className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white">2</span>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="font-medium text-ink">Enter the 6-digit code it shows</p>
              <CodeInput value={code} onChange={setCode} onComplete={confirm} disabled={!setup || confirming} error={!!error} />
              {error && <p className="text-xs font-medium text-danger-700">{error}</p>}
            </div>
          </li>
        </ol>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="accent" loading={confirming} disabled={code.length !== 6} onClick={() => confirm()}>
          Turn on
        </Button>
      </ModalFooter>
    </Modal>
  );
}

/** Send a code to the account email → enter it. */
function EmailSetupModal({ open, onClose, email }) {
  const dispatch = useDispatch();
  const confirming = useSelector((s) => s.auth.loadings.confirmEmailTwoFactor);
  const [sent, setSent] = useState(null);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const send = async () => {
    setSending(true);
    setError('');
    try {
      const { data } = await ApiRequests.sendEnableEmailCode();
      setSent(data);
      setCooldown(data.resendAfterSeconds);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setSent(null);
    setCode('');
    setError('');
    send();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const confirm = async (value = code) => {
    if (value.length !== 6) return setError('Enter the 6-digit code');
    const r = await dispatch(confirmEmailTwoFactorAsyncThunk(value));
    if (r.error) {
      setError(r.payload?.message);
      setCode('');
    } else onClose();
    return undefined;
  };

  return (
    <Modal open={open} onClose={onClose} icon={Mail} title="Turn on email codes" description={`We'll email a 6-digit code to ${email} whenever you sign in.`}>
      <ModalBody className="space-y-3">
        <p className="text-[13.5px] text-navy-800">{sending ? 'Sending a code…' : sent ? <>Enter the code we sent to <strong>{sent.sentTo}</strong>.</> : 'Sending a code…'}</p>
        <CodeInput value={code} onChange={setCode} onComplete={confirm} disabled={!sent || confirming} error={!!error} autoFocus />
        {error && <p className="text-xs font-medium text-danger-700">{error}</p>}
        <button type="button" onClick={send} disabled={cooldown > 0 || sending} className="cursor-pointer text-[13px] font-medium text-navy-700 hover:underline disabled:cursor-default disabled:text-subtle disabled:no-underline">
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </button>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="accent" loading={confirming} disabled={code.length !== 6} onClick={() => confirm()}>
          Turn on
        </Button>
      </ModalFooter>
    </Modal>
  );
}

/** Password check before turning a method off. */
function DisableModal({ method, onClose }) {
  const dispatch = useDispatch();
  const loading = useSelector((s) => s.auth.loadings.disableTwoFactor);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    setPassword('');
    setError('');
  }, [method]);
  const submit = async (e) => {
    e.preventDefault();
    if (!password) return setError('Enter your password');
    const r = await dispatch(disableTwoFactorAsyncThunk({ method, password }));
    if (r.error) setError(r.payload?.message);
    else onClose();
    return undefined;
  };
  return (
    <Modal open={!!method} onClose={onClose} icon={KeyRound} title={method === 'totp' ? 'Turn off the authenticator app?' : 'Turn off email codes?'} description="Confirm with your password. Your account will be less protected.">
      <form onSubmit={submit}>
        <ModalBody>
          <Field label="Current password" error={error}>
            <PasswordInput value={password} onChange={setPassword} autoComplete="current-password" data-autofocus />
          </Field>
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={loading}>
            Turn off
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

function MethodRow({ icon: Icon, title, description, enabled, primary, onToggle }) {
  return (
    <div className="flex items-start gap-4 py-4 first:pt-0 last:pb-0">
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${enabled ? 'bg-navy-900 text-aqua-300' : 'bg-mist-200 text-navy-600'}`}>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-ink">
          {title}
          {enabled && (
            <Badge size="sm" tone="success" dot="bg-emerald-500">
              On
            </Badge>
          )}
          {primary && <Badge size="sm" tone="navy">Used first</Badge>}
        </p>
        <p className="mt-0.5 text-[13px] text-muted">{description}</p>
      </div>
      <Switch checked={enabled} onChange={onToggle} label={<span className="sr-only">{title}</span>} />
    </div>
  );
}

/** Profile card: authenticator app + email codes, each with its own switch. */
export default function TwoFactorCard({ user }) {
  const [modal, setModal] = useState(null); // 'totp' | 'email'
  const [disabling, setDisabling] = useState(null);
  const totp = !!user.totpEnabled;
  const email = !!user.emailTwoFactorEnabled;
  const any = totp || email;

  const toggle = (method, on) => (on ? setModal(method) : setDisabling(method));

  return (
    <Card className="animate-slide-up">
      <CardHeader
        title="Two-step verification"
        description="Ask for a code after your password when you sign in."
        icon={ShieldCheck}
        action={any ? <Badge tone="success" dot="bg-emerald-500">Protected</Badge> : <Badge tone="warning" dot="bg-amber-500">Off</Badge>}
      />
      <CardBody className="divide-y divide-line">
        <MethodRow
          icon={Smartphone}
          title="Authenticator app"
          description="Codes from an app on your phone. Recommended, and works without internet."
          enabled={totp}
          primary={totp}
          onToggle={(on) => toggle('totp', on)}
        />
        <MethodRow
          icon={Mail}
          title="Email codes"
          description={`A one-time code sent to ${user.email}.${totp ? ' Used as a backup when your phone isn’t handy.' : ''}`}
          enabled={email}
          primary={email && !totp}
          onToggle={(on) => toggle('email', on)}
        />
        {any && (
          <p className="flex items-center gap-1.5 pt-4 text-xs text-muted">
            <CheckCircle2 className="size-3.5 text-emerald-600" />
            {totp && email ? 'At sign-in we ask for the app code first; you can switch to an email code.' : 'You will be asked for a code each time you sign in.'}
          </p>
        )}
      </CardBody>
      <TotpSetupModal open={modal === 'totp'} onClose={() => setModal(null)} />
      <EmailSetupModal open={modal === 'email'} onClose={() => setModal(null)} email={user.email} />
      <DisableModal method={disabling} onClose={() => setDisabling(null)} />
    </Card>
  );
}
