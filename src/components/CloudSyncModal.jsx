import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Cloud,
  CloudDownload,
  CloudOff,
  CloudUpload,
  Copy,
  GitMerge,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { isSyncConfigured, SYNC_SQL } from '../lib/sync.js';

const fmtTime = (iso) => {
  if (!iso) return 'Never';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};

/**
 * Cloud Sync modal (Supabase): lets the user connect PC Web & Android APK,
 * toggle Auto-Sync when online, and choose Merge / Sync Removals / Overwrite Cloud / Overwrite Local.
 */
export default function CloudSyncModal({ config, syncing, onSaveConfig, onRunSync, onClose }) {
  const [form, setForm] = useState({
    url: config.url ?? '',
    anonKey: config.anonKey ?? '',
    workspaceKey: config.workspaceKey || 'minamoto-main',
    autoSync: config.autoSync !== false,
    autoMode: config.autoMode || 'merge_with_deletes',
  });
  const [showSetup, setShowSetup] = useState(!isSyncConfigured(config));
  const [copiedSql, setCopiedSql] = useState(false);
  const [status, setStatus] = useState(null); // { ok: boolean, message: string }

  const configured = isSyncConfigured(form);
  const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;

  const saveCfg = (e) => {
    e?.preventDefault();
    const saved = onSaveConfig(form);
    setStatus({ ok: true, message: 'Cloud Sync settings saved.' });
    if (isSyncConfigured(saved)) setShowSetup(false);
  };

  const triggerSync = async (mode, confirmMsg) => {
    if (!configured) {
      setShowSetup(true);
      setStatus({ ok: false, message: 'Enter your Supabase URL, Anon Key, and Workspace Key below first.' });
      return;
    }
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    // Save any edited fields first so sync uses them immediately
    onSaveConfig(form);
    setStatus(null);
    const res = await onRunSync(mode, form);
    setStatus(res);
  };

  const copySql = async () => {
    try {
      await navigator.clipboard.writeText(SYNC_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      window.prompt('Copy this SQL into your Supabase SQL Editor:', SYNC_SQL);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" aria-label="Cloud Sync">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            {online ? <Cloud size={18} className="text-emerald-600" /> : <CloudOff size={18} className="text-slate-400" />}
            <div>
              <h2 className="text-base font-extrabold">Cloud Sync (PC ↔ Phone)</h2>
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

          {/* Sync Actions */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Choose How to Sync Now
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
                    'Overwrite this device with Cloud? Unsaved local items not in the cloud will be replaced.',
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
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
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
                <span className="text-slate-600">Automatically syncs on startup and when Wi-Fi / mobile data reconnects.</span>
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

          {/* Supabase Connection Setup */}
          <section className="rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setShowSetup((s) => !s)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-extrabold uppercase tracking-wider text-slate-700"
            >
              <span>Supabase Connection Setup {configured ? '✓' : '(Required once)'}</span>
              <ChevronDown size={15} className={`transition-transform ${showSetup ? 'rotate-180' : ''}`} />
            </button>

            {showSetup && (
              <form onSubmit={saveCfg} className="space-y-3 border-t border-slate-200 p-3.5">
                <div className="rounded-lg bg-slate-900 p-2.5 text-[11px] text-slate-200">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="font-bold text-amber-300">Step 1: Run this once in Supabase → SQL Editor</span>
                    <button
                      type="button"
                      onClick={copySql}
                      className="inline-flex items-center gap-1 rounded bg-slate-700 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-slate-600"
                    >
                      {copiedSql ? <Check size={11} /> : <Copy size={11} />} {copiedSql ? 'Copied' : 'Copy SQL'}
                    </button>
                  </div>
                  <pre className="overflow-x-auto font-mono text-[10px] leading-relaxed text-slate-300">{SYNC_SQL}</pre>
                </div>

                <div>
                  <label className="label" htmlFor="sync-url">Supabase Project URL</label>
                  <input
                    id="sync-url"
                    type="url"
                    className="input text-xs"
                    placeholder="https://your-project-id.supabase.co"
                    value={form.url}
                    onChange={(e) => setForm({ ...form, url: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="sync-key">Supabase Anon Public Key</label>
                  <input
                    id="sync-key"
                    type="password"
                    className="input text-xs font-mono"
                    placeholder="eyJhbGciOiJIUzI1NiIs..."
                    value={form.anonKey}
                    onChange={(e) => setForm({ ...form, anonKey: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="sync-ws">
                    Workspace Key <span className="font-normal normal-case text-slate-500">(use the same key on PC &amp; phone)</span>
                  </label>
                  <input
                    id="sync-ws"
                    className="input text-xs font-semibold"
                    placeholder="minamoto-main"
                    value={form.workspaceKey}
                    onChange={(e) => setForm({ ...form, workspaceKey: e.target.value })}
                  />
                </div>
                <div className="flex justify-end">
                  <button type="submit" className="btn btn-primary btn-sm">
                    Save Connection
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
