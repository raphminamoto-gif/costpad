import { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { CURRENCIES } from '../lib/format.js';
import { hasPasscode } from '../lib/passcode.js';

const toDateInput = (val) => {
  if (!val) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

export default function SettingsModal({ settings, onSave, onClose }) {
  const [s, setS] = useState(settings);
  const set = (p) => setS((x) => ({ ...x, ...p }));

  return (
    <div className="no-print fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="animate-fade-in absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={onClose} />
      <form
        className="card animate-modal-in relative w-full max-w-md p-5"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            ...s,
            defaultTax: Math.max(0, Number(s.defaultTax) || 0),
            defaultMarkup: Math.max(0, Number(s.defaultMarkup) || 0),
          });
        }}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">Settings</h2>
          <button type="button" className="btn btn-ghost !p-2" onClick={onClose} aria-label="Close settings"><X size={18} /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="label" htmlFor="s-company">Company name (printed on sheets)</label>
            <input id="s-company" className="input" value={s.companyName} onChange={(e) => set({ companyName: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="s-cur">Currency</label>
            <select id="s-cur" className="input" value={s.currency} onChange={(e) => set({ currency: e.target.value })}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>{c.symbol} — {c.code} · {c.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="s-tax">Default VAT %</label>
              <input id="s-tax" type="number" min={0} step="any" className="input input-num" value={s.defaultTax} onChange={(e) => set({ defaultTax: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="s-mk">Default markup %</label>
              <input id="s-mk" type="number" min={0} step="any" className="input input-num" value={s.defaultMarkup} onChange={(e) => set({ defaultMarkup: e.target.value })} />
            </div>
          </div>
          <div className="border-t border-slate-200 pt-3">
            <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Print Form Footer (Document Control)</div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label" htmlFor="s-formcode">Form code</label>
                <input id="s-formcode" className="input" value={s.formCode ?? ''} onChange={(e) => set({ formCode: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="s-ret">Retention period</label>
                <input id="s-ret" className="input" value={s.retentionPeriod ?? ''} onChange={(e) => set({ retentionPeriod: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="s-rev">Date revised</label>
                <input id="s-rev" type="date" className="input" value={toDateInput(s.dateRevised ?? '')} onChange={(e) => set({ dateRevised: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="s-eff">Date effective</label>
                <input id="s-eff" type="date" className="input" value={toDateInput(s.dateEffective ?? '')} onChange={(e) => set({ dateEffective: e.target.value })} />
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-600">Defaults apply to new costings. Changing currency only changes the symbol — amounts are not converted.</p>
          {hasPasscode() && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Lock size={14} className="text-amber-600" />
                <span>Mobile Passcode</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    onClose();
                    window.dispatchEvent(new CustomEvent('costpad:lock', { detail: { mode: 'setup' } }));
                  }}
                >
                  Change PIN
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    onClose();
                    window.dispatchEvent(new CustomEvent('costpad:lock'));
                  }}
                >
                  Lock Now
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary">Save settings</button>
        </div>
      </form>
    </div>
  );
}
