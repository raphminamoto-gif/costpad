import { useMemo, useState } from 'react';
import { Copy, FilePlus2, Pencil, Search, Trash2 } from 'lucide-react';
import { computeCosting } from '../lib/calc.js';
import { fmtDate, fmtQty } from '../lib/format.js';
import { useApp } from '../context/AppContext.jsx';

const haystack = (c) =>
  [
    c.title,
    c.client,
    c.rfqNo,
    c.partNumber,
    c.location,
    c.notes,
    ...(c.materials ?? []).map((m) => m.name),
    ...(c.labor ?? []).map((l) => l.name),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

export default function SavedCostings({ costings, onOpen, onDuplicate, onDelete, onNew }) {
  const { money, formulas } = useApp();
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return costings
      .filter((c) => !q || haystack(c).includes(q))
      .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
      
      .map((c) => ({ c, r: computeCosting(c, formulas) }));
  }, [costings, query, formulas]);

  return (
    <div className="mx-auto max-w-7xl px-3 pb-10 pt-4 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">Saved costings</h1>
          <p className="text-sm text-slate-600">
            {costings.length} record{costings.length === 1 ? '' : 's'} · Duplicate any record to reuse it as a template.
          </p>
        </div>
        <button className="btn btn-primary" onClick={onNew}><FilePlus2 size={16} /> New costing</button>
      </div>

      <div className="relative mb-4 max-w-md">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          className="input !pl-9"
          placeholder="Search by title, client, notes or item…"
          aria-label="Search saved costings"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {rows.length === 0 ? (
        <div className="card p-10 text-center text-slate-600">
          {costings.length === 0 ? 'No saved costings yet.' : `No costings match “${query}”.`}
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ c, r }, idx) => (
            <li
              key={c.id}
              className="card card-hover animate-fade-up flex flex-col p-4"
              style={{ animationDelay: `${Math.min(idx * 35, 210)}ms` }}
              data-testid="saved-card"
            >
              <div className="mb-3 min-w-0">
                <h2 className="line-clamp-2 text-base font-extrabold leading-snug">{c.title || 'Untitled costing'}</h2>
                <p className="mt-0.5 truncate text-sm text-slate-600">
                  {c.client || 'No client'} · {fmtDate(c.date)} · Batch {fmtQty(r.batch)}
                </p>
              </div>
              <dl className="mb-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-100 p-3">
                <div>
                  <dt className="text-[10px] font-bold uppercase text-slate-500">Total cost</dt>
                  <dd className="text-sm font-bold tabular-nums">{money(r.totalCost)}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase text-slate-500">Sell price</dt>
                  <dd className="text-sm font-bold tabular-nums text-amber-800">{money(r.netPrice)}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase text-slate-500">Profit</dt>
                  <dd className={`text-sm font-bold tabular-nums ${r.netProfit < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{money(r.netProfit)}</dd>
                </div>
              </dl>
              <div className="mt-auto flex flex-wrap gap-1.5">
                <button className="btn btn-primary btn-sm" onClick={() => onOpen(c)}><Pencil size={14} /> Open</button>
                <button className="btn btn-outline btn-sm" onClick={() => onDuplicate(c)} title="Duplicate / use as template"><Copy size={14} /> Duplicate</button>
                <button className="btn btn-danger btn-sm ml-auto" onClick={() => onDelete(c)} aria-label={`Delete ${c.title}`}><Trash2 size={14} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
