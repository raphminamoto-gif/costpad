import { useMemo, useState } from 'react';
import { Building2, Plus, Search, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { uid } from '../lib/factories.js';
import { BUSINESS_TYPES } from '../data/seed.js';

const EMPTY = {
  companyName: '',
  contactPerson: '',
  email: '',
  location: '',
  businessType: '',
  taxStatus: '',
};

/**
 * Slide-over drawer for the Client & Info Library ("Client Directory").
 * Stores companies, contacts, emails, addresses/locations, business types,
 * and tax status for instant dropdown autocomplete on Costing & NPD sheets.
 */
export default function ClientDirectoryDrawer({ open, onClose, onSave, onRemove }) {
  const { clients = [] } = useApp();
  const [query, setQuery] = useState('');
  const [form, setForm] = useState(EMPTY);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients
      .filter((c) => {
        if (!q) return true;
        return [c.companyName, c.contactPerson, c.email, c.location, c.businessType]
          .filter(Boolean)
          .some((f) => f.toLowerCase().includes(q));
      })
      .sort((a, b) => (a.companyName || '').localeCompare(b.companyName || ''));
  }, [clients, query]);

  if (!open) return null;

  const add = (e) => {
    e.preventDefault();
    if (!form.companyName.trim()) return;
    onSave({
      id: uid(),
      companyName: form.companyName.trim(),
      contactPerson: form.contactPerson.trim(),
      email: form.email.trim(),
      location: form.location.trim(),
      businessType: form.businessType.trim(),
      taxStatus: form.taxStatus,
    });
    setForm(EMPTY);
    document.getElementById('cli-new-name')?.focus();
  };

  return (
    <div className="no-print fixed inset-0 z-[60] flex justify-end" role="dialog" aria-modal="true" aria-label="Client Directory">
      <div className="animate-fade-in absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="animate-slide-right relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <Building2 size={18} className="text-amber-600" />
            <div>
              <h2 className="text-lg font-extrabold">Client Directory</h2>
              <p className="text-xs text-slate-600">
                Saved companies, contacts, emails, addresses &amp; business types auto-fill when selected.
              </p>
            </div>
          </div>
          <button className="btn btn-ghost !p-2" onClick={onClose} aria-label="Close client directory">
            <X size={18} />
          </button>
        </header>

        {/* Add new client form */}
        <form onSubmit={add} className="space-y-2.5 border-b border-slate-200 bg-slate-50/70 p-4">
          <div className="grid grid-cols-2 gap-2">
            <div className="col-span-2 sm:col-span-1">
              <label className="label" htmlFor="cli-new-name">Company name *</label>
              <input
                id="cli-new-name"
                className="input"
                placeholder="e.g. DYNAMIC PRECISION"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="label" htmlFor="cli-new-contact">Contact person</label>
              <input
                id="cli-new-contact"
                className="input"
                placeholder="e.g. Sir Eisyl Niza"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="label" htmlFor="cli-new-email">Email address</label>
              <input
                id="cli-new-email"
                type="email"
                className="input"
                placeholder="name@company.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="label" htmlFor="cli-new-loc">Address / Location</label>
              <input
                id="cli-new-loc"
                className="input"
                placeholder="e.g. Angeles, Pampanga"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </div>
            <div>
              <label className="label" htmlFor="cli-new-biz">Business type</label>
              <input
                id="cli-new-biz"
                className="input"
                list="cli-biz-types"
                placeholder="e.g. Manufacturing"
                value={form.businessType}
                onChange={(e) => setForm({ ...form, businessType: e.target.value })}
              />
            </div>
            <div>
              <label className="label" htmlFor="cli-new-tax">Tax status</label>
              <select
                id="cli-new-tax"
                className="input"
                value={form.taxStatus}
                onChange={(e) => setForm({ ...form, taxStatus: e.target.value })}
              >
                <option value="">Auto (from VAT %)</option>
                <option value="vatable">Vatable</option>
                <option value="zerorated">Zerorated</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="btn btn-accent btn-sm" disabled={!form.companyName.trim()}>
              <Plus size={15} /> Add company
            </button>
          </div>
          <datalist id="cli-biz-types">
            {BUSINESS_TYPES.map((b) => <option key={b} value={b} />)}
          </datalist>
        </form>

        {/* Search */}
        <div className="border-b border-slate-200 px-4 py-2">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              className="input !pl-8"
              placeholder="Search company, contact, email, location, or business type…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Saved clients list */}
        <ul className="flex-1 divide-y divide-slate-200 overflow-y-auto">
          {items.length === 0 && (
            <li className="p-6 text-center text-sm text-slate-500">
              {query ? 'No matching companies.' : 'No companies saved yet — add your first one above.'}
            </li>
          )}
          {items.map((c) => (
            <li key={c.id} className="space-y-2 px-4 py-3">
              <div className="flex items-center gap-2">
                <input
                  aria-label="Company name"
                  className="input flex-1 font-semibold"
                  placeholder="Company name"
                  value={c.companyName ?? ''}
                  onChange={(e) => onSave({ ...c, companyName: e.target.value })}
                />
                <select
                  aria-label="Tax status"
                  className="input !w-32 text-xs"
                  value={c.taxStatus ?? ''}
                  onChange={(e) => onSave({ ...c, taxStatus: e.target.value })}
                >
                  <option value="">Tax: Auto</option>
                  <option value="vatable">Vatable</option>
                  <option value="zerorated">Zerorated</option>
                </select>
                <button
                  className="btn btn-danger !p-2"
                  aria-label={`Delete ${c.companyName}`}
                  onClick={() => onRemove(c.id)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Contact person"
                  className="input !py-1.5 text-xs"
                  placeholder="Contact person"
                  value={c.contactPerson ?? ''}
                  onChange={(e) => onSave({ ...c, contactPerson: e.target.value })}
                />
                <input
                  aria-label="Email address"
                  className="input !py-1.5 text-xs"
                  placeholder="Email address"
                  value={c.email ?? ''}
                  onChange={(e) => onSave({ ...c, email: e.target.value })}
                />
                <input
                  aria-label="Address / Location"
                  className="input !py-1.5 text-xs"
                  placeholder="Address / Location"
                  value={c.location ?? ''}
                  onChange={(e) => onSave({ ...c, location: e.target.value })}
                />
                <input
                  aria-label="Business type"
                  className="input !py-1.5 text-xs"
                  list="cli-biz-types"
                  placeholder="Business type"
                  value={c.businessType ?? ''}
                  onChange={(e) => onSave({ ...c, businessType: e.target.value })}
                />
              </div>
            </li>
          ))}
        </ul>

        <footer className="border-t border-slate-200 px-4 py-2 text-xs text-slate-500">
          {items.length} compan{items.length === 1 ? 'y' : 'ies'} · edits save automatically
        </footer>
      </aside>
    </div>
  );
}
