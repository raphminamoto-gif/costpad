import { computeCosting, lineTotal, round2, toNum } from './calc.js';
import { isBlankRow } from './factories.js';

const esc = (v) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const num = (n) => round2(n).toFixed(2); // plain number so Excel/Sheets treat it as numeric
const bySubDesc = (a, b) => b.subtotal - a.subtotal || a.name.localeCompare(b.name);

/**
 * Build a clean, column-aligned, sorted CSV for Excel / Google Sheets.
 * Every section uses a consistent 6-column layout:
 *   Col A: Category / Field
 *   Col B: Item / Description / Value
 *   Col C: Qty / Area
 *   Col D: Unit
 *   Col E: Unit Cost / Rate (or Summary Total)
 *   Col F: Subtotal         (or Summary Per Unit)
 */
export function buildCsv(costing, { hideProfit = false, showItems = true, currency = '', formulas } = {}) {
  const r = computeCosting(costing, formulas);
  const rows = [];
  const add = (...cells) => rows.push(cells.map(esc).join(','));
  const blank = () => rows.push('');

  const types = costing.materialTypes ?? {};
  const activeTypes = ['foam', 'carton', 'others']
    .filter((k) => types[k])
    .map((k) => k.toUpperCase())
    .join(' / ');

  // 1. Document Header (2-pair layout across columns A-B and D-E)
  add(hideProfit ? 'QUOTATION' : 'COST BREAKDOWN', '', '', '', '', '');
  add('Item / Title', costing.title || 'Untitled costing', '', 'Date', costing.date || '', '');
  add('Customer / Client', costing.client || '', '', 'MOQ / Batch Size', r.batch, '');
  add('Currency', currency || '', '', 'Part Number', costing.partNumber || '', '');

  const extraMeta = [
    ['RFQ #', costing.rfqNo],
    ['Location', costing.location],
    ['Project Name', costing.projectName],
    ['Material Type', activeTypes],
    ['Costing Category', costing.costingCategory],
    ['Quotation No.', costing.quotationNo],
    ['Tooling Cost', r.toolingCostResolved > 0 ? r.toolingCostResolved : ''],
  ].filter(([, v]) => String(v ?? '').trim() !== '');

  for (let i = 0; i < extraMeta.length; i += 2) {
    const [k1, v1] = extraMeta[i];
    const [k2, v2] = extraMeta[i + 1] ?? ['', ''];
    add(k1, v1, '', k2, v2, '');
  }
  if (String(costing.notes ?? '').trim()) {
    add('Notes / Remarks', costing.notes, '', '', '', '');
  }
  blank();

  // 2. Material Specifications (only if populated)
  if (showItems && costing.materialSpecs) {
    const specRows = [];
    const pushSpec = (group, label, val) => {
      if (String(val ?? '').trim() !== '' && toNum(val) !== 0 || (typeof val === 'string' && val.trim() !== '')) {
        specRows.push([group, label, val]);
      }
    };
    const { foam, carton, others } = costing.materialSpecs;
    if (foam) {
      pushSpec('Foam', 'Foam Type', foam.type);
      pushSpec('Foam', 'Density', foam.density);
      pushSpec('Foam', 'Material Size', foam.matlSize);
      if (toNum(foam.buyingPrice) > 0) pushSpec('Foam', 'Buying Price', num(toNum(foam.buyingPrice)));
      pushSpec('Foam', 'Supplier', foam.supplier);
      pushSpec('Foam', '# of Outs', foam.outs);
      pushSpec('Foam', 'Prod. Dim.', foam.prodDim);
      if (toNum(foam.matlPrice) > 0) pushSpec('Foam', 'Material Price', num(toNum(foam.matlPrice)));
    }
    if (carton) {
      pushSpec('Carton', 'Flute Type', carton.fluteType);
      pushSpec('Carton', 'Paper Comb.', carton.paperComb);
      if (carton.matlSizeW || carton.matlSizeL) {
        pushSpec('Carton', 'Material Size', `${carton.matlSizeW || ''} x ${carton.matlSizeL || ''}`.trim());
      }
      if (toNum(carton.buyingPrice) > 0) pushSpec('Carton', 'Buying Price', num(toNum(carton.buyingPrice)));
      pushSpec('Carton', 'Supplier', carton.supplier);
      pushSpec('Carton', '# of Outs', carton.outs);
      pushSpec('Carton', 'Prod. Dim.', carton.prodDim);
      if (toNum(carton.matlPrice) > 0) pushSpec('Carton', 'Material Price', num(toNum(carton.matlPrice)));
    }
    if (others) {
      pushSpec('Others', 'Material Type', others.type);
      pushSpec('Others', 'Total Volume', others.totalVolume);
      pushSpec('Others', 'Material Size', others.matlSize);
      if (toNum(others.buyingPrice) > 0) pushSpec('Others', 'Buying Price', num(toNum(others.buyingPrice)));
      pushSpec('Others', 'Supplier', others.supplier);
      pushSpec('Others', '# of Outs', others.outs);
      pushSpec('Others', 'Prod. Dim.', others.prodDim);
      if (toNum(others.matlPrice) > 0) pushSpec('Others', 'Material Price', num(toNum(others.matlPrice)));
    }
    if (specRows.length > 0) {
      add('MATERIAL SPECIFICATIONS', '', '', '', '', '');
      add('Material', 'Specification', 'Value', '', '', '');
      specRows.forEach(([g, l, v]) => add(g, l, v, '', '', ''));
      blank();
    }
  }

  // 3. Unified, Sorted Itemized Cost Table (all Subtotals aligned in Col F)
  if (showItems) {
    add('ITEMIZED COST BREAKDOWN', '', '', '', '', '');
    add('Category', 'Item / Description', 'Qty / Area', 'Unit', 'Unit Cost / Rate', 'Subtotal');

    // Materials (spec materials + line materials, sorted by subtotal descending)
    const matItems = [];
    if (r.foamMatlPrice > 0) matItems.push({ name: 'Foam Material Spec', qty: 1, unit: 'spec', unitCost: r.foamMatlPrice, subtotal: r.foamMatlPrice });
    if (r.cartonMatlPrice > 0) matItems.push({ name: 'Carton Material Spec', qty: 1, unit: 'spec', unitCost: r.cartonMatlPrice, subtotal: r.cartonMatlPrice });
    if (r.othersMatlPrice > 0) matItems.push({ name: 'Other Material Spec', qty: 1, unit: 'spec', unitCost: r.othersMatlPrice, subtotal: r.othersMatlPrice });
    (costing.materials ?? [])
      .filter((x) => !isBlankRow(x))
      .forEach((x) =>
        matItems.push({
          name: x.name,
          qty: toNum(x.qty),
          unit: x.unit,
          unitCost: toNum(x.unitCost),
          subtotal: lineTotal(x.qty, x.unitCost),
        }),
      );
    matItems.sort(bySubDesc);
    if (matItems.length > 0) {
      matItems.forEach((x) => add('Materials', x.name, x.qty, x.unit, num(x.unitCost), num(x.subtotal)));
      add('', '', '', '', 'Materials Subtotal', num(r.materials));
    }

    // Labor (sorted by subtotal descending)
    const laborItems = (costing.labor ?? [])
      .filter((x) => !isBlankRow(x))
      .map((x) => ({
        name: x.name,
        qty: toNum(x.qty),
        unit: x.unit,
        unitCost: toNum(x.unitCost),
        subtotal: lineTotal(x.qty, x.unitCost),
      }))
      .sort(bySubDesc);
    if (laborItems.length > 0) {
      laborItems.forEach((x) => add('Labor', x.name, x.qty, x.unit, num(x.unitCost), num(x.subtotal)));
      add('', '', '', '', 'Labor Subtotal', num(r.labor));
    }

    // Consumables (if any, sorted by charge descending)
    const consItems = (costing.consumables ?? [])
      .filter((x) => toNum(x.charge) > 0 || String(x.totalArea ?? '').trim() !== '')
      .map((x) => ({
        name: x.name,
        area: x.totalArea || '',
        subtotal: round2(toNum(x.charge)),
      }))
      .sort(bySubDesc);
    if (consItems.length > 0) {
      consItems.forEach((x) => add('Consumables', x.name, x.area, '', num(x.subtotal), num(x.subtotal)));
      add('', '', '', '', 'Consumables Subtotal', num(r.consumables));
    }

    // Overhead & Others (structured othersSpec + custom overhead rows, sorted by cost descending)
    const os = costing.othersSpec ?? {};
    const ohItems = [];
    if (toNum(os.bladeMold) > 0) ohItems.push({ name: 'Blade / Mold', subtotal: round2(toNum(os.bladeMold)) });
    if (toNum(os.overhead) > 0) ohItems.push({ name: os.overheadFreq ? `Overhead (${os.overheadFreq})` : 'Overhead', subtotal: round2(toNum(os.overhead)) });
    if (r.safetyFactor > 0) ohItems.push({ name: `${r.safetyFactorPct}% Safety Factor`, subtotal: r.safetyFactor });
    if (toNum(os.othersCost) > 0) ohItems.push({ name: 'Others', subtotal: round2(toNum(os.othersCost)) });
    (costing.overhead ?? [])
      .filter((x) => !isBlankRow(x))
      .forEach((x) => ohItems.push({ name: x.name, subtotal: round2(toNum(x.cost)) }));
    ohItems.sort(bySubDesc);
    if (ohItems.length > 0) {
      ohItems.forEach((x) => add('Overhead', x.name, '', '', '', num(x.subtotal)));
      add('', '', '', '', 'Overhead Subtotal', num(r.overhead));
    }
    blank();
  }

  // 4. Cost & Pricing Summary (Total in Col E, Per Unit in Col F — aligned under table!)
  add('SUMMARY', '', '', '', 'Total', 'Per Unit');
  if (!hideProfit) {
    add('Cost', 'Materials', '', '', num(r.materials), '');
    add('Cost', 'Labor', '', '', num(r.labor), '');
    if (r.consumables > 0) add('Cost', 'Consumables', '', '', num(r.consumables), '');
    add('Cost', 'Overhead & Others', '', '', num(r.overhead), '');
    add('Cost', 'Total Production Cost', '', '', num(r.totalCost), num(r.costPerUnit));
    add(
      'Pricing',
      r.mode === 'markup' ? 'Markup %' : 'Target Margin %',
      '',
      '',
      `${round2(r.pricingValue).toFixed(2)}%`,
      '',
    );
  }
  add('Pricing', 'Selling Price (Before Discount)', '', '', num(r.listPrice), num(r.listPricePerUnit));
  if (r.discountAmount > 0) {
    add('Pricing', 'Discount', '', '', num(-r.discountAmount), num(-r.discountPerUnit));
  }
  add('Pricing', 'Selling Price (Excl. VAT)', '', '', num(r.netPrice), num(r.netPricePerUnit));
  add('Pricing', `VAT (${round2(r.taxRate).toFixed(2)}%)`, '', '', num(r.taxAmount), num(r.taxPerUnit));
  add('Pricing', 'Total Amount Due (Incl. VAT)', '', '', num(r.grandTotal), num(r.grandTotalPerUnit));

  if (!hideProfit) {
    add('Profit', 'Estimated Net Profit', '', '', num(r.netProfit), num(r.netProfitPerUnit));
    add('Profit', 'Effective Margin %', '', '', `${round2(r.effectiveMargin).toFixed(2)}%`, '');
    if (r.targetPrice > 0) {
      add('Profit', 'Target Price', '', '', num(r.targetPrice), '');
      add('Profit', 'Margin if Hit TP % (after income tax)', '', '', `${round2(r.remainingMarginIfHitTP).toFixed(2)}%`, '');
    }
  }
  return rows.join('\r\n');
}

export function downloadCsv(costing, options = {}) {
  const text = '\uFEFF' + buildCsv(costing, options); // BOM → Excel reads UTF-8 (₱, ²) correctly
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safe = (costing.title || 'costing').replace(/[^\w\-]+/g, '_').slice(0, 60);
  a.href = url;
  a.download = `${safe}_${costing.date || 'costing'}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
