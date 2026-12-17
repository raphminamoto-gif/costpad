import { useMemo, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { LABOR_UNITS, UNITS, uid } from '../lib/factories.js';

const TABS = [
  { value: 'material', label: 'Materials' },
  { value: 'labor', label: 'Labor rates' },
  { value: 'description', label: 'Item Descriptions' },
];

export default function ItemLibraryDrawer({ open, onClose, onSave, onRemove, onSaveDescription, onRemoveDescription }) {
  const { library, descriptions = [], symbol } = useApp();
  const [tab, setTab] = useState('material');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState({ name: '', unit: 'pcs', unitCost: '' });

  const items = useMemo(
    () =>
      library
        .filter((i) => i.category === tab && i.name.toLowerCase().includes(query.trim().toLowerCase()))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [library, tab, query],
  );

  const descItems = useMemo(
    () =>
      descriptions
        .filter((d) => (d.text || '').toLowerCase().includes(query.trim().toLowerCase()))
        .sort((a, b) => (a.text || '').localeCompare(b.text || '')),
    [descriptions, query],
  );

  if (!open) return null;

  const isDesc = tab === 'description';
  const units = tab === 'labor' ? LABOR_UNITS : UNITS;
  const switchTab = (t) => {
    setTab(t);
    setForm({ name: '', unit: t === 'labor' ? 'hrs' : 'pcs', unitCost: '' });
  };

  const add = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (isDesc) {
      onSaveDescription?.({ id: uid(), text: form.name.trim() });
    } else {
      onSave({ id: uid(), category: tab, name: form.name.trim(), unit: form.unit || units[0], unitCost: Number(form.unitCost) || 0 });
    }
    setForm((f) => ({ ...f, name: '', unitCost: '' }));
    document.getElementById('lib-new-name')?.focus();
  };

  return (
    <div className="no-print fixed inset-0 z-[60] flex justify-end" role="dialog" aria-modal="true" aria-label="Item Library">
      <div className="animate-fade-in absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="animate-slide-right relative flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="text-lg font-extrabold">Item Library</h2>
            <p className="text-xs text-slate-600">Saved prices appear as suggestions while you type in a costing.</p>
          </div>
          <button className="btn btn-ghost !p-2" onClick={onClose} aria-label="Close library"><X size={18} /></button>
        </header>

        <div className="space-y-3 border-b border-slate-200 p-4">
          <div className="inline-flex w-full rounded-md border border-slate-300 bg-slate-100 p-0.5">
            {TABS.map((t) => (
              <button
                key={t.value}
                onClick={() => switchTab(t.value)}
                aria-pressed={tab === t.value}
                className={`flex-1 rounded px-3 py-1.5 text-sm font-bold ${tab === t.value ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-white'}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {isDesc ? (
            <form onSubmit={add} className="flex items-end gap-2">
              <div className="flex-1">
                <label className="label" htmlFor="lib-new-name">Item description</label>
                <input
                  id="lib-new-name"
                  className="input"
                  placeholder="e.g. RSC BOX NO PRINT, 535 X 440 X 230MM"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-accent" disabled={!form.name.trim()} aria-label="Add item description">
                <Plus size={16} /> Add
              </button>
            </form>
          ) : (
            <form onSubmit={add} className="grid grid-cols-[1fr_5.5rem_6.5rem_auto] items-end gap-2">
              <div className="col-span-4 sm:col-span-1">
                <label className="label" htmlFor="lib-new-name">{tab === 'labor' ? 'Role' : 'Item'}</label>
                <input id="lib-new-name" className="input" placeholder={tab === 'labor' ? 'New role' : 'New item'} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="lib-new-unit">Unit</label>
                <input id="lib-new-unit" className="input" list="lib-units" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="lib-new-cost">{symbol} Price</label>
                <input id="lib-new-cost" type="number" min={0} step="any" inputMode="decimal" className="input input-num" placeholder="0" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-accent" disabled={!form.name.trim()} aria-label="Add to library"><Plus size={16} /> Add</button>
              <datalist id="lib-units">{units.map((u) => <option key={u} value={u} />)}</datalist>
            </form>
          )}
        </div>

        <div className="border-b border-slate-200 px-4 py-2">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input className="input !pl-8" placeholder="Search library…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>

        <ul className="flex-1 divide-y divide-slate-200 overflow-y-auto">
          {isDesc ? (
            <>
              {descItems.length === 0 && (
                <li className="p-6 text-center text-sm text-slate-500">
                  {query ? 'No matches.' : 'No item descriptions saved yet — add one above.'}
                </li>
              )}
              {descItems.map((d) => (
                <li key={d.id} className="flex items-center gap-2 px-4 py-2">
                  <input
                    aria-label="Item description"
                    className="input flex-1"
                    value={d.text}
                    onChange={(e) => onSaveDescription?.({ ...d, text: e.target.value })}
                  />
                  <button
                    className="btn btn-danger !p-2"
                    aria-label={`Delete ${d.text}`}
                    onClick={() => onRemoveDescription?.(d.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </>
          ) : (
            <>
              {items.length === 0 && (
                <li className="p-6 text-center text-sm text-slate-500">
                  {query ? 'No matches.' : 'Nothing saved yet — add your first item above.'}
                </li>
              )}
              {items.map((i) => (
                <li key={i.id} className="grid grid-cols-[1fr_5rem_6rem_auto] items-center gap-2 px-4 py-2">
                  <input aria-label="Name" className="input" value={i.name} onChange={(e) => onSave({ ...i, name: e.target.value })} />
                  <input aria-label="Unit" className="input" list="lib-units" value={i.unit} onChange={(e) => onSave({ ...i, unit: e.target.value })} />
                  <input aria-label="Unit cost" type="number" min={0} step="any" className="input input-num" value={i.unitCost} onChange={(e) => onSave({ ...i, unitCost: e.target.value })} />
                  <button className="btn btn-danger !p-2" aria-label={`Delete ${i.name}`} onClick={() => onRemove(i.id)}><Trash2 size={16} /></button>
                </li>
              ))}
            </>
          )}
        </ul>
        <footer className="border-t border-slate-200 px-4 py-2 text-xs text-slate-500">
          {isDesc
            ? `${descItems.length} description${descItems.length === 1 ? '' : 's'} · edits save automatically`
            : `${items.length} item${items.length === 1 ? '' : 's'} · edits save automatically`}
        </footer>
      </aside>
    </div>
  );
}
