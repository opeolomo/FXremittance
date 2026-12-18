import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { TextField } from '../components/Field';
import { Logo } from '../components/Layout';
import { ShieldIcon } from '../components/icons';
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
    <div className="mx-auto flex max-w-md flex-col px-4 py-10 sm:py-16">
      <div className="card p-6 sm:p-8">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <h1 className="text-center text-xl font-semibold">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p className="mt-1 text-center text-sm text-slate-500">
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
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </p>
          )}
          <button className="btn-primary w-full py-3.5" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          {mode === 'login' ? 'New to FXRemit?' : 'Already have an account?'}{' '}
          <Link to={`/${other}?next=${encodeURIComponent(next)}`} className="font-semibold text-brand-700 hover:underline">
            {mode === 'login' ? 'Create an account' : 'Log in'}
          </Link>
        </p>
      </div>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-500">
        <ShieldIcon className="size-4" /> Passwords are hashed; sessions use secure, HttpOnly cookies.
      </p>
    </div>
  );
}
