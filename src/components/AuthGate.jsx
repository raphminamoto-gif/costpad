import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { isNativeApp } from '../lib/saveFile.js';
import { useMediaQuery } from '../lib/useMediaQuery.js';
import { isSessionUnlocked, markSessionUnlocked } from '../lib/passcode.js';
import MobilePasscodeScreen from './MobilePasscodeScreen.jsx';
import logoUrl from '../assets/logo.png';
import appIconUrl from '../assets/app-icon.png';

/**
 * Protected Route Gate:
 * - On Mobile / Android APK: uses an offline-first 4-digit phone-lockscreen Passcode
 *   so the app works with zero internet required (Cloud Sync can still be linked anytime).
 * - On Desktop PC: requires a verified Supabase Auth session.
 */
export default function AuthGate({ children }) {
  const { user, loading, signIn, signUp, resetPassword } = useAuth();
  const isDesktop = useMediaQuery('(min-width: 1024px) and (min-height: 500px)');
  const usePasscodeGate = isNativeApp() || !isDesktop;
  const [unlocked, setUnlocked] = useState(() => isSessionUnlocked());
  const [pinInitialMode, setPinInitialMode] = useState(undefined);
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  // Allow locking or changing passcode from anywhere (Header menu / Settings)
  useEffect(() => {
    const onLock = (e) => {
      markSessionUnlocked(false);
      setPinInitialMode(e?.detail?.mode);
      setUnlocked(false);
    };
    window.addEventListener('costpad:lock', onLock);
    return () => window.removeEventListener('costpad:lock', onLock);
  }, []);

  // Mobile / Android APK: 100% offline passcode lockscreen (never waits on internet)
  if (usePasscodeGate) {
    if (!unlocked) {
      return (
        <MobilePasscodeScreen
          initialMode={pinInitialMode}
          onUnlocked={() => {
            markSessionUnlocked(true);
            setPinInitialMode(undefined);
            setUnlocked(true);
          }}
        />
      );
    }
    return children;
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-100 p-6 text-slate-600">
        <img src={appIconUrl} alt="CostPad" className="h-12 w-12 animate-pulse rounded-2xl object-cover shadow-lg" />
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
              <img src={appIconUrl} alt="CostPad" className="h-9 w-9 rounded-xl object-cover shadow-sm" />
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
