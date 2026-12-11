import { fmtPercent } from '../lib/format.js';
import { useApp } from '../context/AppContext.jsx';

const Row = ({ label, total, unit, bold, muted, negative, hint }) => (
  <tr className={bold ? 'font-bold text-slate-900' : muted ? 'text-slate-600' : 'text-slate-800'}>
    <td className="py-1 pr-2 text-sm">
      {label}
      {hint && <span className="block text-[11px] font-normal text-slate-500">{hint}</span>}
    </td>
    <td className={`py-1 pr-2 text-right text-sm tabular-nums ${negative ? 'text-red-700' : ''}`}>{total}</td>
    <td className={`py-1 text-right text-sm tabular-nums ${negative ? 'text-red-700' : ''}`}>{unit ?? ''}</td>
  </tr>
);

const Segmented = ({ value, options, onChange, label }) => (
  <div role="group" aria-label={label} className="inline-flex rounded-md border border-slate-300 bg-slate-100 p-0.5">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        aria-pressed={value === o.value}
        onClick={() => onChange(o.value)}
        className={`rounded px-2.5 py-1 text-xs font-bold transition-colors ${
          value === o.value ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-700 hover:bg-white'
        }`}
      >
        {o.label}
      </button>
    ))}
  </div>
);

/** Live summary. `r` = computeCosting() result; `onPricing(patch)` edits costing.pricing. */
export default function SummaryPanel({ r, pricing, onPricing, batchSize }) {
  const { money, symbol } = useApp();
  const profitNegative = r.netProfit < 0;

  return (
    <div className="space-y-4 text-slate-900">
      {r.formulaErrors?.length > 0 && (
        <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-2 text-xs text-red-800">
          <b>Formula problem:</b> {r.formulaErrors.map((e) => `${e.key} (${e.error})`).join('; ')}. Fix it on the
          Formulas screen.
        </div>
      )}
      <div>
        <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">Cost</h3>
        <table className="w-full">
          <thead className="sr-only">
            <tr><th>Item</th><th>Total</th><th>Per unit</th></tr>
          </thead>
          <tbody>
            <Row label="Materials" total={money(r.materials)} muted />
            <Row label="Labor" total={money(r.labor)} muted />
            {r.consumables > 0 && <Row label="Consumables" total={money(r.consumables)} muted />}
            <Row label="Overhead" total={money(r.overhead)} muted />
          </tbody>
          <tbody className="border-t border-slate-300">
            <Row label="Total Production Cost" total={money(r.totalCost)} bold />
            <Row
              label="Cost per Unit"
              total={money(r.costPerUnit)}
              hint={`Total ÷ ${Number(r.batch).toLocaleString('en-US', { maximumFractionDigits: 4 })} ${r.batch === 1 ? 'unit' : 'units'}${Number(batchSize) > 0 ? '' : ' (batch size defaults to 1)'}`}
              bold
            />
          </tbody>
        </table>
      </div>

      <div className="space-y-3 rounded-lg bg-slate-100 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-600">Pricing</span>
          <Segmented
            label="Pricing method"
            value={pricing.mode}
            onChange={(mode) => onPricing({ mode })}
            options={[
              { value: 'markup', label: 'Markup %' },
              { value: 'margin', label: 'Margin %' },
            ]}
          />
        </div>
        <div>
          <label className="label" htmlFor="pricing-value">
            {pricing.mode === 'markup' ? 'Markup on cost' : 'Target profit margin on price'}
          </label>
          <div className="flex items-center gap-2">
            <input
              id="pricing-value"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              className="input input-num"
              value={pricing.value ?? ''}
              onChange={(e) => onPricing({ value: e.target.value })}
            />
            <span className="text-sm font-bold">%</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-600">
            {pricing.mode === 'markup'
              ? `= ${fmtPercent(r.equivalentMargin)} margin on selling price`
              : `= ${Number.isFinite(r.equivalentMarkup) ? fmtPercent(r.equivalentMarkup) : '∞'} markup on cost`}
            {pricing.mode === 'margin' && Number(pricing.value) >= 100 && (
              <span className="font-semibold text-red-700"> · Margin must be below 100% (capped at 99.99%)</span>
            )}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="label !mb-0" htmlFor="discount">Discount</label>
              <Segmented
                label="Discount type"
                value={pricing.discountType}
                onChange={(discountType) => onPricing({ discountType })}
                options={[
                  { value: 'percent', label: '%' },
                  { value: 'flat', label: symbol },
                ]}
              />
            </div>
            <input
              id="discount"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              className="input input-num"
              value={pricing.discount ?? ''}
              onChange={(e) => onPricing({ discount: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="tax-rate">Tax / VAT %</label>
            <input
              id="tax-rate"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              className="input input-num"
              value={pricing.taxRate ?? ''}
              onChange={(e) => onPricing({ taxRate: e.target.value })}
            />
          </div>
        </div>
      </div>

      <div className="rounded-lg bg-slate-900 p-3 text-white">
        <div className="mb-1 grid grid-cols-[1fr_auto_auto] gap-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">
          <span>Suggested Selling Price</span>
          <span className="w-28 text-right">Total</span>
          <span className="w-24 text-right">Per unit</span>
        </div>
        <div className="grid grid-cols-[1fr_auto_auto] items-baseline gap-2">
          <span className="text-sm text-slate-300">excl. VAT</span>
          <span className="w-28 text-right text-xl font-extrabold tabular-nums text-amber-400" data-testid="net-price">{money(r.netPrice)}</span>
          <span className="w-24 text-right text-sm font-bold tabular-nums text-amber-300" data-testid="net-price-unit">{money(r.netPricePerUnit)}</span>
        </div>
      </div>

      <table className="w-full">
        <thead className="sr-only">
          <tr><th>Item</th><th>Total</th><th>Per unit</th></tr>
        </thead>
        <tbody>
          <Row label="List price" total={money(r.listPrice)} unit={money(r.listPricePerUnit)} muted />
          {r.discountAmount > 0 && (
            <Row label="Discount" total={`-${money(r.discountAmount)}`} unit={`-${money(r.discountPerUnit)}`} muted />
          )}
          <Row label={`VAT ${fmtPercent(r.taxRate)}`} total={money(r.taxAmount)} unit={money(r.taxPerUnit)} muted />
          <Row label="Total incl. VAT (client pays)" total={money(r.grandTotal)} unit={money(r.grandTotalPerUnit)} bold />
        </tbody>
        <tbody className="border-t border-slate-300">
          <Row
            label="Estimated Net Profit"
            total={money(r.netProfit)}
            unit={money(r.netProfitPerUnit)}
            negative={profitNegative}
            bold
            hint={`${fmtPercent(r.effectiveMargin)} margin · ${fmtPercent(r.effectiveMarkup)} markup after discount`}
          />
          {r.targetPrice > 0 && (
            <Row
              label="Margin if Hit TP"
              total={fmtPercent(r.remainingMarginIfHitTP)}
              negative={r.remainingMarginIfHitTP < 0}
              hint={`Target ${money(r.targetPrice)} · profit ${money(r.tpProfit)} · income tax ${money(r.tpIncomeTax)} · new BC ${money(r.tpNewBC)}`}
            />
          )}
        </tbody>
      </table>
    </div>
  );
}
