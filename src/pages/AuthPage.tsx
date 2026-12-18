import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { TextField } from '../components/Field';
import { Logo } from '../components/Layout';
import { BoltIcon, EyeIcon, LockIcon, ShieldIcon } from '../components/icons';
import { useAuth } from '../state/AuthContext';

/** Only allow in-app redirect targets. */
export const safeNext = (next: string | null) => (next && /^\/[a-z0-9/_-]*$/i.test(next) ? next : '/send');

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { me, login, signup, enabled } = useAuth();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  if (!enabled) return <Navigate to="/" replace />;
  if (me) return <Navigate to={me.kyc.status === 'approved' ? next : `/verify?next=${encodeURIComponent(next)}`} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    setFieldErrors({});
    try {
      if (mode === 'signup') await signup(email, password, fullName);
      else await login(email, password);
      navigate(mode === 'signup' ? `/verify?next=${encodeURIComponent(next)}` : next, { replace: true });
    } catch (err) {
      const e2 = err as Error & { details?: { path: string; message: string }[] };
      const fe = Object.fromEntries((e2.details ?? []).map((d) => [d.path, d.message]));
      setFieldErrors(fe);
      setError(Object.keys(fe).length ? undefined : e2.message);
    } finally {
      setBusy(false);
    }
  };

  const other = mode === 'login' ? 'signup' : 'login';
  return (
    <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-8 sm:px-6 sm:py-14 lg:grid-cols-2 lg:gap-16">
      <aside className="hero relative hidden overflow-hidden rounded-[2rem] p-10 lg:block">
        <p className="eyebrow text-brand-200">FXRemit</p>
        <h2 className="mt-3 text-3xl leading-tight font-extrabold tracking-tight">Money that moves as fast as you do.</h2>
        <ul className="mt-8 space-y-5">
          {[
            { icon: EyeIcon, title: 'Real rates, every fee upfront', body: 'Mid-market rate plus a small, visible margin.' },
            { icon: BoltIcon, title: 'Fast payouts', body: 'Bank, mobile wallet or alias in 30 countries.' },
            { icon: LockIcon, title: 'Your account, protected', body: 'Verified identity, hashed passwords, secure sessions.' },
          ].map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-brand-200 ring-1 ring-white/15">
                <Icon className="size-[22px]" />
              </span>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="block text-sm text-brand-100/75">{body}</span>
              </span>
            </li>
          ))}
        </ul>
      </aside>
      <div className="mx-auto w-full max-w-md">
      <div className="card p-6 sm:p-8">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <h1 className="text-center text-2xl font-bold tracking-tight">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p className="mt-1 text-center text-sm text-muted">
          {mode === 'login' ? 'Log in to send money and track your transfers.' : 'It takes a few minutes, including identity verification.'}
        </p>

        <form className="mt-6 space-y-4" onSubmit={submit} noValidate>
          {mode === 'signup' && (
            <TextField id="full-name" label="Full name" value={fullName} onChange={setFullName} autoComplete="name" error={fieldErrors.fullName} />
          )}
          <TextField
            id="email"
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            autoComplete="email"
            inputMode="email"
            error={fieldErrors.email}
          />
          <TextField
            id="password"
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            hint={mode === 'signup' ? 'At least 10 characters. A short phrase works well.' : undefined}
            error={fieldErrors.password}
          />
          {error && (
            <p role="alert" className="rounded-2xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
              {error}
            </p>
          )}
          <button className="btn-primary w-full py-3.5" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-fg-2">
          {mode === 'login' ? 'New to FXRemit?' : 'Already have an account?'}{' '}
          <Link to={`/${other}?next=${encodeURIComponent(next)}`} className="font-semibold text-ink hover:underline">
            {mode === 'login' ? 'Create an account' : 'Log in'}
          </Link>
        </p>
      </div>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted">
        <ShieldIcon className="size-4" /> Passwords are hashed; sessions use secure, HttpOnly cookies.
      </p>
      </div>
    </div>
  );
}
