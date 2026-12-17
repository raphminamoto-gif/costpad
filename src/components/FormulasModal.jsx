import { useMemo, useState } from 'react';
import { RotateCcw, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import { evaluate } from '../lib/formula.js';
import { CONSTANT_DEFS, DEFAULT_CONSTANTS, DEFAULT_EXPRS, FORMULA_DEFS, resolveFormulas } from '../lib/formulaDefs.js';

/** Example inputs (taken from your workbook) so every formula can be tried live. */
const MM = 25.4;
const SAMPLES = {
  cartonRollW: { W_mm: 725, W_in: 725 / MM },
  cartonPrice: { W_mm: 725, L_mm: 2016, W_in: 725 / MM, L_in: 2016 / MM, roll: 30, price: 3.54, outs: 1 },
  foamPrice: { price: 12, outs: 2 },
  othersPrice: { price: 100, outs: 4 },
  safetyFactor: { cartonMatl: 58.5354, totalMatl: 58.5354, safetyPct: 12 },
  othersCost: { cartonMatl: 58.5354, totalMatl: 58.5354, othersPct: 12 },
  tpProfit: { tp: 210, bc: 66.369 },
  tpTax: { tp: 210, bc: 66.369, profit: 143.631 },
  tpNewBc: { tp: 210, bc: 66.369, profit: 143.631, tax: 43.089 },
  tpMargin: { tp: 210, bc: 66.369, profit: 143.631, tax: 43.089, newBc: 109.458 },
  tooling: { totalMm: 2852 },
  rscSheetW: { L: 535, W: 440, H: 230 },
  rscSheetL: { L: 535, W: 440, H: 230 },
  rscMultiOut: { sheetW: 725, outs: 2 },
};
const EXPECTED = {
  cartonRollW: 30,
  cartonPrice: 58.5354,
  foamPrice: 24,
  othersPrice: 25,
  safetyFactor: 7.0243,
  othersCost: 7.0243,
  tpProfit: 143.631,
  tpTax: 43.089,
  tpNewBc: 109.458,
  tpMargin: 47.877,
  tooling: 3228.15,
  rscSheetW: 725,
  rscSheetL: 2016,
  rscMultiOut: 1460,
};

const fmt = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 4 });

export default function FormulasModal({ formulas, onSave, onClose }) {
  const [constants, setConstants] = useState(() => ({ ...formulas.constants }));
  const [exprs, setExprs] = useState(() => ({ ...formulas.exprs }));

  const results = useMemo(() => {
    const out = {};
    for (const d of FORMULA_DEFS) {
      out[d.key] = evaluate(exprs[d.key], { ...constants, ...SAMPLES[d.key] });
    }
    return out;
  }, [exprs, constants]);

  const hasError = Object.values(results).some((r) => !r.ok);
  const changedCount =
    FORMULA_DEFS.filter((d) => exprs[d.key].trim() !== DEFAULT_EXPRS[d.key]).length +
    CONSTANT_DEFS.filter((d) => Number(constants[d.key]) !== DEFAULT_CONSTANTS[d.key]).length;

  const groups = [...new Set(FORMULA_DEFS.map((d) => d.group))];

  const save = () => {
    // Only store what differs from the Excel defaults.
    const exprOverrides = {};
    FORMULA_DEFS.forEach((d) => {
      if (exprs[d.key].trim() !== DEFAULT_EXPRS[d.key]) exprOverrides[d.key] = exprs[d.key].trim();
    });
    const constOverrides = {};
    CONSTANT_DEFS.forEach((d) => {
      const n = Number(constants[d.key]);
      if (Number.isFinite(n) && n !== DEFAULT_CONSTANTS[d.key]) constOverrides[d.key] = n;
    });
    onSave({ exprs: exprOverrides, constants: constOverrides });
  };

  const resetAll = () => {
    const d = resolveFormulas(null);
    setConstants({ ...d.constants });
    setExprs({ ...d.exprs });
  };

  return (
    <div className="no-print fixed inset-0 z-[60] flex justify-end" role="dialog" aria-modal="true" aria-label="Formulas">
      <div className="animate-fade-in absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="animate-slide-right relative flex h-full w-full max-w-3xl flex-col bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-3">
          <div>
            <h2 className="text-lg font-extrabold">Formulas</h2>
            <p className="text-xs text-slate-600">
              These are the exact formulas from your Excel workbook. Edit any of them and every sheet, the printable
              form and the exports update instantly. {changedCount > 0 ? `${changedCount} changed from the Excel default.` : 'Nothing changed from Excel.'}
            </p>
          </div>
          <button className="btn btn-ghost !p-2" onClick={onClose} aria-label="Close formulas"><X size={18} /></button>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-4">
          <section>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Constants (used inside formulas)</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {CONSTANT_DEFS.map((d) => {
                const changed = Number(constants[d.key]) !== DEFAULT_CONSTANTS[d.key];
                return (
                  <div key={d.key} className={`rounded-lg border p-2.5 ${changed ? 'border-amber-400 bg-amber-50' : 'border-slate-200'}`}>
                    <label className="label !mb-0.5" htmlFor={`c-${d.key}`}>{d.label}</label>
                    <div className="flex items-center gap-2">
                      <input
                        id={`c-${d.key}`}
                        type="number"
                        step="any"
                        className="input input-num !py-1.5"
                        value={constants[d.key]}
                        onChange={(e) => setConstants((c) => ({ ...c, [d.key]: e.target.value }))}
                      />
                      {changed && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm shrink-0"
                          title={`Back to ${DEFAULT_CONSTANTS[d.key]}`}
                          onClick={() => setConstants((c) => ({ ...c, [d.key]: DEFAULT_CONSTANTS[d.key] }))}
                        >
                          <RotateCcw size={13} />
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      <code>{d.key}</code> · {d.hint}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {groups.map((g) => (
            <section key={g}>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{g}</h3>
              <div className="space-y-3">
                {FORMULA_DEFS.filter((d) => d.group === g).map((d) => {
                  const res = results[d.key];
                  const changed = exprs[d.key].trim() !== DEFAULT_EXPRS[d.key];
                  return (
                    <div key={d.key} className={`rounded-lg border p-3 ${!res.ok ? 'border-red-400 bg-red-50' : changed ? 'border-amber-400 bg-amber-50' : 'border-slate-200'}`}>
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                        <label className="text-sm font-bold" htmlFor={`f-${d.key}`}>{d.label}</label>
                        {changed && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setExprs((x) => ({ ...x, [d.key]: DEFAULT_EXPRS[d.key] }))}
                          >
                            <RotateCcw size={13} /> Back to Excel formula
                          </button>
                        )}
                      </div>
                      <p className="mb-1.5 text-[11px] text-slate-500">Excel: <code>{d.excel}</code></p>
                      <input
                        id={`f-${d.key}`}
                        spellCheck={false}
                        className="input font-mono text-[13px]"
                        value={exprs[d.key]}
                        onChange={(e) => setExprs((x) => ({ ...x, [d.key]: e.target.value }))}
                      />
                      <p className="mt-1.5 text-[11px] text-slate-600">
                        Variables: {d.vars.map((v) => <code key={v} className="mr-1 rounded bg-slate-100 px-1">{v}</code>)}
                        {d.varHelp && <span className="text-slate-500"> — {d.varHelp}</span>}
                      </p>
                      <p className={`mt-1 flex items-center gap-1.5 text-xs font-semibold ${res.ok ? 'text-emerald-700' : 'text-red-700'}`}>
                        {res.ok ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                        {res.ok
                          ? <>Example result: {fmt(res.value)} <span className="font-normal text-slate-500">(Excel gives {fmt(EXPECTED[d.key])} for the same example)</span></>
                          : res.error}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          <p className="rounded-md bg-slate-100 p-3 text-xs text-slate-600">
            You can use <code>+ − * / ^ ( )</code> and the functions <code>min max round ceil floor abs sqrt ceilTo(x, step)</code>.
            Constants above can be used in any formula. In any number cell on the sheet you can also type a formula
            such as <code>=105/300</code>.
          </p>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-3">
          <button className="btn btn-outline" onClick={resetAll} disabled={changedCount === 0}>
            <RotateCcw size={15} /> Reset everything to Excel
          </button>
          <div className="flex gap-2">
            <button className="btn btn-outline" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" onClick={save} disabled={hasError} title={hasError ? 'Fix the highlighted formulas first' : ''}>
              Save formulas
            </button>
          </div>
        </footer>
      </aside>
    </div>
  );
}
