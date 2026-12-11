import { useEffect, useRef } from 'react';
import { BookmarkPlus, Plus, Trash2 } from 'lucide-react';
import Autocomplete from './Autocomplete.jsx';
import NumberField from './NumberField.jsx';
import { useApp } from '../context/AppContext.jsx';
import { lineTotal } from '../lib/calc.js';
import { LABOR_UNITS, UNITS, newLaborRow, newMaterialRow, newOverheadRow } from '../lib/factories.js';

/**
 * One config drives all three tables. Grid classes are written out in full so
 * Tailwind can see them. Mobile layout (<md): name + delete on row 1, numeric
 * fields on row 2, subtotal on row 3. Desktop (md+): one aligned row.
 */
export const SECTIONS = {
  materials: {
    title: 'Materials / Supplies',
    addLabel: 'Add material',
    libCategory: 'material',
    makeRow: newMaterialRow,
    subtotalLabel: 'Materials subtotal',
    grid: 'md:grid-cols-[minmax(0,1fr)_5.5rem_6.5rem_7.5rem_8.5rem_4.5rem]',
    cols: [
      { key: 'name', label: 'Item', kind: 'text', placeholder: 'e.g. Kraft Liner Board', mobile: 'col-span-2 md:col-span-1', autocomplete: true },
      { key: 'qty', label: 'Qty', kind: 'number' },
      { key: 'unit', label: 'Unit', kind: 'unit', units: UNITS },
      { key: 'unitCost', label: 'Unit cost', kind: 'number' },
      { key: '_total', label: 'Subtotal', kind: 'total', compute: (r) => lineTotal(r.qty, r.unitCost), mobile: 'col-span-3 md:col-span-1' },
    ],
  },
  labor: {
    title: 'Labor / Manpower',
    addLabel: 'Add labor',
    libCategory: 'labor',
    makeRow: newLaborRow,
    subtotalLabel: 'Labor subtotal',
    grid: 'md:grid-cols-[minmax(0,1fr)_5.5rem_6.5rem_7.5rem_8.5rem_4.5rem]',
    cols: [
      { key: 'name', label: 'Role / Task', kind: 'text', placeholder: 'e.g. Press Operator', mobile: 'col-span-2 md:col-span-1', autocomplete: true },
      { key: 'qty', label: 'Hours / Days', kind: 'number' },
      { key: 'unit', label: 'Unit', kind: 'unit', units: LABOR_UNITS },
      { key: 'unitCost', label: 'Rate', kind: 'number' },
      { key: '_total', label: 'Subtotal', kind: 'total', compute: (r) => lineTotal(r.qty, r.unitCost), mobile: 'col-span-3 md:col-span-1' },
    ],
  },
  overhead: {
    title: 'Overhead & Miscellaneous',
    addLabel: 'Add expense',
    libCategory: null,
    makeRow: newOverheadRow,
    subtotalLabel: 'Overhead subtotal',
    grid: 'md:grid-cols-[minmax(0,1fr)_8.5rem_4.5rem]',
    cols: [
      { key: 'name', label: 'Expense', kind: 'text', placeholder: 'e.g. Utilities, delivery', mobile: 'col-span-2 md:col-span-1' },
      { key: 'cost', label: 'Cost', kind: 'number', mobile: 'col-span-3 md:col-span-1' },
    ],
  },
};

const alignRight = (kind) => kind === 'number' || kind === 'total';

export default function LineItemTable({ section, icon: Icon, rows, subtotal, onChange, onAdd, onRemove, onSaveToLibrary }) {
  const cfg = SECTIONS[section];
  const { library, money } = useApp();
  const rootRef = useRef(null);
  const pendingFocus = useRef(null);
  const items = cfg.libCategory ? library.filter((i) => i.category === cfg.libCategory) : [];

  // Focus a cell that only exists after the next render (e.g. a newly added row).
  useEffect(() => {
    if (!pendingFocus.current) return;
    focusCell(pendingFocus.current);
    pendingFocus.current = null;
  });

  const focusCell = (cellId) => {
    const el = rootRef.current?.querySelector(`[data-cell="${cellId}"]`);
    if (el) {
      el.focus();
      el.select?.();
    }
  };

  const addRow = () => {
    const row = cfg.makeRow();
    pendingFocus.current = `${row.id}|${cfg.cols[0].key}`;
    onAdd(row);
  };

  // Enter → same column on next row; on the last row → append a new row.
  const onKeyDown = (e) => {
    if (e.key !== 'Enter' || e.defaultPrevented) return;
    const cell = e.target.dataset?.cell;
    if (!cell) return;
    e.preventDefault();
    const [rowId, colKey] = cell.split('|');
    const idx = rows.findIndex((r) => r.id === rowId);
    if (idx >= 0 && idx < rows.length - 1) focusCell(`${rows[idx + 1].id}|${colKey}`);
    else addRow();
  };

  const pickFromLibrary = (row, item) => {
    onChange(row.id, { name: item.name, unit: item.unit, unitCost: item.unitCost });
    focusCell(`${row.id}|qty`);
  };

  const rowGrid = `grid grid-cols-3 items-end gap-x-2 gap-y-2 ${cfg.grid}`;

  return (
    <section className="card" aria-label={cfg.title}>
      <header className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-900">
          <Icon size={16} className="text-amber-600" aria-hidden /> {cfg.title}
        </h2>
        <span className="text-sm font-bold tabular-nums">{money(subtotal)}</span>
      </header>

      <div ref={rootRef} onKeyDown={onKeyDown} className="px-4 py-3">
        <div className={`mb-1 hidden px-0 text-[11px] font-semibold uppercase tracking-wide text-slate-500 md:grid md:gap-x-2 ${cfg.grid}`}>
          {cfg.cols.map((c) => (
            <div key={c.key} className={alignRight(c.kind) ? 'pr-2.5 text-right' : 'pl-0.5'}>{c.label}</div>
          ))}
          <div />
        </div>

        {rows.length === 0 && (
          <p className="py-3 text-sm text-slate-500">No rows yet — add one below.</p>
        )}

        <div className="divide-y divide-slate-200 md:divide-y-0 md:space-y-1.5">
          {rows.map((row) => (
            <div key={row.id} className={`${rowGrid} py-2.5 first:pt-0 md:py-0`}>
              {cfg.cols.map((c) => {
                const cellId = `${row.id}|${c.key}`;
                const wrap = `${c.mobile ?? ''} min-w-0`;
                const mobileLabel = (
                  <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-500 md:hidden">
                    {c.label}
                  </span>
                );
                if (c.kind === 'total') {
                  return (
                    <div key={c.key} className={`${wrap} flex items-center justify-between md:block`}>
                      {mobileLabel}
                      <div className="pr-2.5 text-right text-sm font-semibold tabular-nums text-slate-900 md:py-2">
                        {money(c.compute(row))}
                      </div>
                    </div>
                  );
                }
                if (c.kind === 'text' && c.autocomplete) {
                  return (
                    <div key={c.key} className={wrap}>
                      {mobileLabel}
                      <Autocomplete
                        data-cell={cellId}
                        aria-label={c.label}
                        placeholder={c.placeholder}
                        value={row[c.key]}
                        items={items}
                        onChange={(v) => onChange(row.id, { [c.key]: v })}
                        onPick={(item) => pickFromLibrary(row, item)}
                      />
                    </div>
                  );
                }
                if (c.kind === 'number') {
                  return (
                    <div key={c.key} className={wrap}>
                      {mobileLabel}
                      <NumberField
                        data-cell={cellId}
                        aria-label={c.label}
                        className="input input-num"
                        placeholder="0"
                        value={row[c.key] ?? ''}
                        onChange={(v) => onChange(row.id, { [c.key]: v })}
                      />
                    </div>
                  );
                }
                return (
                  <div key={c.key} className={wrap}>
                    {mobileLabel}
                    <input
                      data-cell={cellId}
                      aria-label={c.label}
                      className="input"
                      type="text"
                      list={c.kind === 'unit' ? `units-${section}` : undefined}
                      placeholder={c.placeholder}
                      value={row[c.key] ?? ''}
                      onChange={(e) => onChange(row.id, { [c.key]: e.target.value })}
                    />
                  </div>
                );
              })}
              <div className="col-start-3 row-start-1 flex items-center justify-end gap-0.5 md:col-start-auto md:row-start-auto">
                {cfg.libCategory && (
                  <button
                    type="button"
                    tabIndex={-1}
                    title="Save to Item Library"
                    aria-label="Save row to Item Library"
                    disabled={!String(row.name).trim()}
                    onClick={() => onSaveToLibrary(cfg.libCategory, row)}
                    className="rounded-md p-2 text-slate-500 hover:bg-amber-100 hover:text-slate-900 disabled:opacity-30 disabled:hover:bg-transparent"
                  >
                    <BookmarkPlus size={16} />
                  </button>
                )}
                <button
                  type="button"
                  tabIndex={-1}
                  title="Delete row"
                  aria-label="Delete row"
                  onClick={() => onRemove(row.id)}
                  className="rounded-md p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>

        {cfg.cols.some((c) => c.kind === 'unit') && (
          <datalist id={`units-${section}`}>
            {cfg.cols.find((c) => c.kind === 'unit').units.map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
        )}

        <div className="mt-3 flex items-center justify-between">
          <button type="button" onClick={addRow} className="btn btn-outline btn-sm">
            <Plus size={14} /> {cfg.addLabel}
          </button>
          <span className="hidden text-xs text-slate-500 md:inline">
            <kbd className="rounded border border-slate-300 bg-slate-50 px-1">Enter</kbd> on last row adds a new one
          </span>
        </div>
      </div>
    </section>
  );
}
