import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudOff,
  CloudUpload,
  GitMerge,
  LogOut,
  Mail,
  RefreshCw,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const fmtTime = (iso) => {
  if (!iso) return 'Never';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};

/**
 * Authenticated Cloud Sync & Account modal.
 * Signed-in users sync automatically across PC Web & Android APK via Supabase RLS.
 */
export default function CloudSyncModal({ user, config, syncing, onSaveConfig, onRunSync, onSignOut, onClose }) {
  const { signIn, signUp } = useAuth();
  const [form, setForm] = useState({
    autoSync: config.autoSync !== false,
    autoMode: config.autoMode || 'merge_with_deletes',
  });
  const [status, setStatus] = useState(null); // { ok: boolean, message: string }
  const [authMode, setAuthMode] = useState('signin');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = authEmail.trim();
    if (!cleanEmail || authPassword.length < 6) {
      setStatus({ ok: false, message: 'Enter a valid email and a password (6+ characters).' });
      return;
    }
    setAuthBusy(true);
    setStatus(null);
    try {
      if (authMode === 'signin') {
        const { error } = await signIn(cleanEmail, authPassword);
        if (error) setStatus({ ok: false, message: error.message });
        else setStatus({ ok: true, message: 'Signed in! You can now sync with the cloud.' });
      } else {
        const { data, error } = await signUp(cleanEmail, authPassword);
        if (error) setStatus({ ok: false, message: error.message });
        else if (!data.session) {
          setStatus({ ok: true, message: 'Account created! Check your email to confirm, then sign in.' });
          setAuthMode('signin');
        } else {
          setStatus({ ok: true, message: 'Account created and signed in!' });
        }
      }
    } catch (err) {
      setStatus({ ok: false, message: err?.message || 'Sign in failed — check internet connection.' });
    } finally {
      setAuthBusy(false);
    }
  };

  const triggerSync = async (mode, confirmMsg) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setStatus(null);
    const res = await onRunSync(mode);
    setStatus(res);
  };

  return (
    <div className="no-print fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" aria-label="Cloud Sync">
      <div className="animate-fade-in absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className="animate-modal-in relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            {online ? <Cloud size={18} className="text-emerald-600" /> : <CloudOff size={18} className="text-slate-400" />}
            <div>
              <h2 className="text-base font-extrabold">Cloud Sync &amp; Account</h2>
              <p className="text-[11px] text-slate-500">
                {online ? 'Online' : 'Offline'} · Last synced: <b>{fmtTime(config.lastSyncedAt)}</b>
              </p>
            </div>
          </div>
          <button className="btn btn-ghost !p-2" onClick={onClose} aria-label="Close Cloud Sync">
            <X size={18} />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {!user ? (
            /* Optional Cloud Account Sign-In (for Mobile Passcode users who want PC ↔ Phone sync) */
            <form onSubmit={handleAuthSubmit} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Connect Cloud Sync (Optional)</h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  CostPad already works 100% offline with your passcode. Sign in when online to sync your costings between Phone &amp; PC.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1">
                <button
                  type="button"
                  onClick={() => { setAuthMode('signin'); setStatus(null); }}
                  className={`rounded-md py-1.5 text-xs font-extrabold ${authMode === 'signin' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('signup'); setStatus(null); }}
                  className={`rounded-md py-1.5 text-xs font-extrabold ${authMode === 'signup' ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
                >
                  Create Account
                </button>
              </div>
              {status && (
                <div className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${status.ok ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-red-300 bg-red-50 text-red-900'}`}>
                  {status.ok ? <CheckCircle2 size={15} className="mt-0.5 shrink-0" /> : <AlertTriangle size={15} className="mt-0.5 shrink-0" />}
                  <span>{status.message}</span>
                </div>
              )}
              <div>
                <label className="label" htmlFor="sync-email">Email</label>
                <div className="relative">
                  <Mail size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="sync-email"
                    type="email"
                    className="input !pl-9"
                    placeholder="you@company.com"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="sync-pass">Password</label>
                <input
                  id="sync-pass"
                  type="password"
                  className="input"
                  placeholder="••••••••"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                />
              </div>
              <button type="submit" disabled={authBusy || !online} className="btn btn-primary w-full">
                {!online ? 'Connect to internet to sign in' : authBusy ? 'Please wait…' : authMode === 'signin' ? 'Sign In & Enable Sync' : 'Create Account'}
              </button>
            </form>
          ) : (
            <>
          {/* Signed-in Account Card */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-900 text-amber-400">
                <User size={15} />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Signed in as</div>
                <div className="truncate text-xs font-extrabold text-slate-900">{user?.email || 'Account'}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="btn btn-outline btn-sm shrink-0 text-red-700 hover:bg-red-50"
            >
              <LogOut size={14} /> Sign Out
            </button>
          </div>

          {status && (
            <div
              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                status.ok
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-red-300 bg-red-50 text-red-900'
              }`}
            >
              {status.ok ? <CheckCircle2 size={15} className="mt-0.5 shrink-0" /> : <AlertTriangle size={15} className="mt-0.5 shrink-0" />}
              <span>{status.message}</span>
            </div>
          )}

          {/* 4 Sync Modes */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Sync Now (PC ↔ Phone)
            </h3>

            <button
              type="button"
              disabled={syncing || !online}
              onClick={() => triggerSync('merge')}
              className="flex w-full items-start gap-3 rounded-xl border border-slate-300 bg-white p-3 text-left transition-colors hover:border-amber-500 hover:bg-amber-50/40 disabled:opacity-50"
            >
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-800">
                <GitMerge size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-extrabold text-slate-900">Smart Merge (Add &amp; Update)</div>
                <p className="text-xs text-slate-600">
                  Combines PC &amp; phone — adds new items from both and keeps the newest edits. <b>Never deletes anything.</b>
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={syncing || !online}
              onClick={() => triggerSync('merge_with_deletes')}
              className="flex w-full items-start gap-3 rounded-xl border-2 border-slate-900 bg-slate-900 p-3 text-left text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
            >
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-500 text-slate-900">
                <RefreshCw size={18} className={syncing ? 'animate-spin' : ''} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-extrabold">Two-Way Sync (Add, Update &amp; Remove)</div>
                <p className="text-xs text-slate-300">
                  Syncs new items, edits, <b>and deletions</b> between your PC web app and Android phone.
                </p>
              </div>
            </button>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={syncing || !online}
                onClick={() =>
                  triggerSync(
                    'push',
                    'Overwrite Cloud with this device? Everything online will be replaced with what is on this device right now.',
                  )
                }
                className="flex flex-col items-start gap-1 rounded-xl border border-slate-300 bg-white p-3 text-left hover:border-amber-500 hover:bg-amber-50/40 disabled:opacity-50"
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                  <CloudUpload size={15} className="text-amber-600" /> Overwrite Cloud
                </div>
                <p className="text-[11px] leading-snug text-slate-500">
                  Replace online data with this device.
                </p>
              </button>

              <button
                type="button"
                disabled={syncing || !online}
                onClick={() =>
                  triggerSync(
                    'pull',
                    'Overwrite this device with Cloud? Local items not in the cloud will be replaced.',
                  )
                }
                className="flex flex-col items-start gap-1 rounded-xl border border-red-200 bg-white p-3 text-left hover:border-red-400 hover:bg-red-50/40 disabled:opacity-50"
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-red-800">
                  <CloudDownload size={15} /> Overwrite Device
                </div>
                <p className="text-[11px] leading-snug text-slate-500">
                  Replace this device with cloud data.
                </p>
              </button>
            </div>
          </section>

          {/* Auto-Sync Setting */}
          <section className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-slate-900"
                checked={form.autoSync}
                onChange={(e) => {
                  const next = { ...form, autoSync: e.target.checked };
                  setForm(next);
                  onSaveConfig(next);
                }}
              />
              <span className="text-xs leading-snug">
                <b className="block text-slate-900">Auto-sync whenever this device connects to the internet</b>
                <span className="text-slate-600">Automatically syncs on sign-in, startup, and when Wi-Fi / mobile data reconnects.</span>
              </span>
            </label>

            {form.autoSync && (
              <div className="pl-6">
                <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">Auto-sync mode</label>
                <select
                  className="input !py-1.5 text-xs"
                  value={form.autoMode}
                  onChange={(e) => {
                    const next = { ...form, autoMode: e.target.value };
                    setForm(next);
                    onSaveConfig(next);
                  }}
                >
                  <option value="merge_with_deletes">Two-Way Sync (Add, Update &amp; Remove)</option>
                  <option value="merge">Smart Merge (Add &amp; Update only — never delete)</option>
                </select>
              </div>
            )}
          </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
