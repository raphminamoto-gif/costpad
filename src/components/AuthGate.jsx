import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, Mail, Smartphone } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import logoUrl from '../assets/logo.png';

/**
 * Protected Route Gate: requires a verified Supabase Auth session before
 * rendering the CostPad workspace. Persists sessions in localStorage so
 * signed-in users can keep working offline on both PC & Android APK.
 */
export default function AuthGate({ children }) {
  const { user, loading, signIn, signUp, resetPassword } = useAuth();
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-100 p-6 text-slate-600">
        <div className="grid h-12 w-12 animate-pulse place-items-center rounded-2xl bg-slate-900 text-amber-400 shadow-lg">
          <Smartphone size={24} />
        </div>
        <div className="text-sm font-semibold">Checking session…</div>
      </div>
    );
  }

  if (user) return children;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (mode !== 'reset' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signin') {
        const { error: err } = await signIn(cleanEmail, password);
        if (err) setError(err.message);
      } else if (mode === 'signup') {
        const { data, error: err } = await signUp(cleanEmail, password);
        if (err) setError(err.message);
        else if (!data.session) {
          setInfo('Account created! Check your email to confirm your address, then sign in.');
          setMode('signin');
        }
      } else {
        const { error: err } = await resetPassword(cleanEmail);
        if (err) setError(err.message);
        else setInfo('Password reset link sent — check your inbox.');
      }
    } catch (err) {
      setError(err?.message || 'Authentication failed. Check your internet connection.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 px-4 py-8">
      <div className="animate-fade-up w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="bg-slate-900 px-6 py-5 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-amber-500 text-slate-900">
                <Smartphone size={20} />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight">CostPad</h1>
                <p className="text-[11px] text-slate-300">Cloud-Synced Packaging Costing</p>
              </div>
            </div>
            <img src={logoUrl} alt="Mina Moto" className="h-7 w-auto rounded bg-white px-1.5 py-0.5 object-contain" />
          </div>
        </div>

        <form onSubmit={submit} className="space-y-4 p-6">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
                setInfo('');
              }}
              className={`rounded-md py-2 text-xs font-extrabold transition-colors ${
                mode === 'signin' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
                setInfo('');
              }}
              className={`rounded-md py-2 text-xs font-extrabold transition-colors ${
                mode === 'signup' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
              <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
              <span>{info}</span>
            </div>
          )}

          <div>
            <label className="label" htmlFor="auth-email">Email Address</label>
            <div className="relative">
              <Mail size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                className="input !pl-9"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          {mode !== 'reset' && (
            <div>
              <label className="label" htmlFor="auth-password">Password</label>
              <div className="relative">
                <Lock size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  className="input !pl-9"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>
          )}

          <button type="submit" disabled={busy} className="btn btn-primary w-full !py-2.5">
            {busy
              ? 'Please wait…'
              : mode === 'signin'
                ? 'Sign In to CostPad'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Password Reset Link'}
          </button>

          <div className="flex items-center justify-between pt-1 text-xs">
            {mode !== 'reset' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setError('');
                  setInfo('');
                }}
                className="font-semibold text-slate-600 hover:text-slate-900 hover:underline"
              >
                Forgot password?
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError('');
                  setInfo('');
                }}
                className="font-semibold text-slate-600 hover:text-slate-900 hover:underline"
              >
                ← Back to Sign In
              </button>
            )}
            <span className="text-[11px] text-slate-400">Secured by Supabase Auth</span>
          </div>
        </form>
      </div>
      <p className="mt-4 max-w-md text-center text-xs text-slate-500">
        Sign in with the same account on your PC and Android phone to automatically sync your Saved Costings, Client Directory, Item Library, and Formulas.
      </p>
    </div>
  );
}
