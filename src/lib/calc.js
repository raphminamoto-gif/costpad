import { evaluate } from './formula.js';
import { resolveFormulas } from './formulaDefs.js';

/**
 * Pure costing math. No React, no DOM — fully unit-testable.
 *
 * Rounding policy: every money amount is rounded to cents at the step where it
 * is produced (line subtotal → category subtotal → price → discount → VAT), so
 * the figures printed on a sheet always foot exactly.
 *
 * Pricing model
 *   totalCost   = materials + labor + overhead
 *   listPrice   = markup mode : totalCost × (1 + m/100)
 *                 margin mode : totalCost ÷ (1 − m/100)      (m < 100)
 *   discount    = % of listPrice, or a flat amount (capped at listPrice)
 *   netPrice    = listPrice − discount              ← "selling price" ex-VAT
 *   vat         = netPrice × taxRate/100
 *   grandTotal  = netPrice + vat                    ← what the client pays
 *   netProfit   = netPrice − totalCost              (VAT is pass-through)
 */

export const toNum = (v) => {
  if (v === '' || v === null || v === undefined) return 0;
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

/** Round to 2 decimals, half away from zero, tolerant of binary float noise. */
export const round2 = (n) => {
  if (!Number.isFinite(n)) return 0;
  const sign = n < 0 ? -1 : 1;
  const r = (Math.round(Math.abs(n) * 100 + 1e-7) / 100) * sign;
  return r === 0 ? 0 : r;
};

const clamp = (n, min, max) => Math.min(Math.max(n, min), max);

export const lineTotal = (qty, unitCost) => round2(toNum(qty) * toNum(unitCost));

const sum = (rows, fn) => round2(rows.reduce((acc, r) => acc + fn(r), 0));

/** markup % → equivalent margin % (of selling price) */
export const markupToMargin = (m) => (m / (100 + m)) * 100;
/** margin % → equivalent markup % (of cost). Margin must be < 100. */
export const marginToMarkup = (g) => (g >= 100 ? Infinity : (g / (100 - g)) * 100);

const hasValue = (v) => v !== '' && v !== null && v !== undefined && String(v).trim() !== '';

/**
 * Formula runner. Every number the Excel workbook calculates goes through
 * here so it can be changed on the Formulas screen. Bad formulas never crash
 * the sheet: they evaluate to 0 and are reported in `formulaErrors`.
 */
function makeRunner(formulas, errors) {
  const f = resolveFormulas(formulas);
  return (key, vars) => {
    const res = evaluate(f.exprs[key], { ...f.constants, ...vars });
    if (!res.ok) {
      if (!errors.some((e) => e.key === key)) errors.push({ key, error: res.error });
      return 0;
    }
    return res.value;
  };
}

/**
 * Material Price (row 8) for Foam / Carton / Others.
 * Like Excel, the results are kept at full precision (only DISPLAY is rounded),
 * unless the user types a Matl Price by hand, which always wins.
 */
export function computeMaterialSpecs(specs = {}, formulas, errors = []) {
  const run = makeRunner(formulas, errors);
  const mmPerInch = resolveFormulas(formulas).constants.mmPerInch;
  const outsOf = (s) => (toNum(s.outs) > 0 ? toNum(s.outs) : 1);

  const foam = specs.foam ?? {};
  const foamAuto = toNum(foam.buyingPrice) > 0 ? run('foamPrice', { price: toNum(foam.buyingPrice), outs: outsOf(foam) }) : 0;
  const foamRaw = hasValue(foam.matlPrice) ? toNum(foam.matlPrice) : foamAuto;

  const carton = specs.carton ?? {};
  const cartonWIn = toNum(carton.matlSizeW) > 0 ? toNum(carton.matlSizeW) / mmPerInch : 0;
  const cartonLIn = toNum(carton.matlSizeL) > 0 ? toNum(carton.matlSizeL) / mmPerInch : 0;
  const cartonRollAuto =
    cartonWIn > 0
      ? run('cartonRollW', { W_mm: toNum(carton.matlSizeW), W_in: cartonWIn })
      : 0;
  const cartonRollIn = toNum(carton.rollWidthIn) > 0 ? toNum(carton.rollWidthIn) : cartonRollAuto;
  const cartonAuto =
    toNum(carton.buyingPrice) > 0 && cartonRollIn > 0 && cartonLIn > 0
      ? run('cartonPrice', {
          W_mm: toNum(carton.matlSizeW),
          L_mm: toNum(carton.matlSizeL),
          W_in: cartonWIn,
          L_in: cartonLIn,
          roll: cartonRollIn,
          price: toNum(carton.buyingPrice),
          outs: outsOf(carton),
        })
      : 0;
  const cartonRaw = hasValue(carton.matlPrice) ? toNum(carton.matlPrice) : cartonAuto;
  const sqInPerSqFt = resolveFormulas(formulas).constants.sqInPerSqFt;
  const cartonSqFt = cartonRollIn > 0 && cartonLIn > 0 ? (cartonRollIn * cartonLIn) / sqInPerSqFt : 0;

  const others = specs.others ?? {};
  const othersAuto = toNum(others.buyingPrice) > 0 ? run('othersPrice', { price: toNum(others.buyingPrice), outs: outsOf(others) }) : 0;
  const othersRaw = hasValue(others.matlPrice) ? toNum(others.matlPrice) : othersAuto;

  return {
    foamAuto: round2(foamAuto),
    foamRaw,
    foamMatlPrice: round2(foamRaw),
    cartonWIn,
    cartonLIn,
    cartonRollIn,
    cartonSqFt,
    cartonAuto: round2(cartonAuto),
    cartonRaw,
    cartonMatlPrice: round2(cartonRaw),
    othersAuto: round2(othersAuto),
    othersRaw,
    othersMatlPrice: round2(othersRaw),
    specRaw: foamRaw + cartonRaw + othersRaw,
    specMaterials: round2(foamRaw + cartonRaw + othersRaw),
  };
}

/** Die-cut blade tooling: total mm of blade → inches → × rate (Excel G43:G48). */
export function computeTooling(rows = [], formulas, errors = []) {
  const run = makeRunner(formulas, errors);
  const totalMm = (rows ?? []).reduce((a, r) => a + toNum(r.size) * toNum(r.qty), 0);
  const auto = totalMm > 0 ? run('tooling', { totalMm }) : 0;
  return { totalMm, auto: round2(auto) };
}

/** RSC box (inside L × W × H, mm) → board size, like the "RSC CAL" sheet. */
export function computeRscBoard({ L, W, H }, formulas, outsList = [2, 3, 4], errors = []) {
  const run = makeRunner(formulas, errors);
  const vars = { L: toNum(L), W: toNum(W), H: toNum(H) };
  if (!(vars.L > 0 && vars.W > 0 && vars.H > 0)) return { sheetW: 0, sheetL: 0, multi: [] };
  const sheetW = run('rscSheetW', vars);
  const sheetL = run('rscSheetL', vars);
  const multi = outsList.map((outs) => ({ outs, width: run('rscMultiOut', { sheetW, outs }) }));
  return { sheetW, sheetL, multi };
}

export function computeCosting(costing, formulas) {
  const errors = [];
  const run = makeRunner(formulas, errors);
  const ms = computeMaterialSpecs(costing.materialSpecs, formulas, errors);
  const {
    foamMatlPrice,
    cartonMatlPrice,
    othersMatlPrice,
    specMaterials,
    specRaw,
    cartonRaw,
    cartonWIn,
    cartonLIn,
    cartonRollIn,
    cartonSqFt,
  } = ms;

  const lineMaterials = sum(costing.materials ?? [], (r) => lineTotal(r.qty, r.unitCost));
  const materialsRaw = specRaw + lineMaterials;
  const materials = round2(materialsRaw);

  const labor = sum(costing.labor ?? [], (r) => lineTotal(r.qty, r.unitCost));
  const consumables = sum(costing.consumables ?? [], (r) => round2(toNum(r.charge)));

  const os = costing.othersSpec ?? {};
  const hasOthersSpec = Boolean(
    costing.othersSpec &&
      (toNum(os.bladeMold) > 0 ||
        toNum(os.overhead) > 0 ||
        hasValue(os.othersCost) ||
        hasValue(os.safetyFactorManual) ||
        specRaw > 0),
  );

  // Safety factor: Excel L22 = G17 × 12%   (formula editable)
  const safetyFactorPct = hasValue(os.safetyFactorPct) ? Math.max(0, toNum(os.safetyFactorPct)) : 12;
  const safetyAuto =
    cartonRaw > 0 || specRaw > 0
      ? run('safetyFactor', { cartonMatl: cartonRaw, totalMatl: specRaw, safetyPct: safetyFactorPct })
      : 0;
  const safetyRaw = hasValue(os.safetyFactorManual) ? toNum(os.safetyFactorManual) : hasOthersSpec ? safetyAuto : 0;
  const safetyFactor = round2(safetyRaw);

  // Others: Excel L23 = SUM(row 17) × 12%   (formula editable)
  const othersPct = hasValue(os.othersPct) ? Math.max(0, toNum(os.othersPct)) : 12;
  const othersAuto = specRaw > 0 ? run('othersCost', { cartonMatl: cartonRaw, totalMatl: specRaw, othersPct }) : 0;
  const othersRaw = hasValue(os.othersCost)
    ? toNum(os.othersCost)
    : hasOthersSpec && 'othersPct' in os
      ? othersAuto
      : 0;
  const othersCostResolved = round2(othersRaw);

  const batch = toNum(costing.batchSize) > 0 ? toNum(costing.batchSize) : 1;
  const overheadSpecRaw = hasValue(os.overhead)
    ? toNum(os.overhead)
    : toNum(os.overheadRate) > 0
      ? toNum(os.overheadRate) / batch
      : 0;
  const overheadSpecResolved = round2(overheadSpecRaw);

  const othersSpecRaw = toNum(os.bladeMold) + overheadSpecRaw + safetyRaw + othersRaw;
  const othersSpecTotal = round2(othersSpecRaw);
  const lineOverhead = sum(costing.overhead ?? [], (r) => round2(toNum(r.cost)));
  const overheadRaw = othersSpecRaw + lineOverhead;
  const overhead = round2(overheadRaw);

  const totalRaw = materialsRaw + labor + consumables + overheadRaw; // Excel B28 (full precision)
  const totalCost = round2(totalRaw);
  const costPerUnit = round2(totalCost / batch);

  // Tooling (die-cut blade): manual value wins, otherwise computed from blade rows
  const tooling = computeTooling(costing.toolingRows, formulas, errors);
  const toolingCostResolved = hasValue(costing.toolingCost) ? toNum(costing.toolingCost) : tooling.auto;

  // Target-price check: Excel Q20:Q24  (MARGIN IF HIT TP = remaining margin after income tax)
  const targetPrice = toNum(costing.targetPrice);
  let tpProfit = null;
  let tpIncomeTax = null;
  let tpNewBC = null;
  let remainingMarginIfHitTP = null;
  if (targetPrice > 0) {
    tpProfit = run('tpProfit', { tp: targetPrice, bc: totalRaw });
    tpIncomeTax = run('tpTax', { tp: targetPrice, bc: totalRaw, profit: tpProfit });
    tpNewBC = run('tpNewBc', { tp: targetPrice, bc: totalRaw, profit: tpProfit, tax: tpIncomeTax });
    remainingMarginIfHitTP = run('tpMargin', {
      tp: targetPrice,
      bc: totalRaw,
      profit: tpProfit,
      tax: tpIncomeTax,
      newBc: tpNewBC,
    });
    tpProfit = round2(tpProfit);
    tpIncomeTax = round2(tpIncomeTax);
    tpNewBC = round2(tpNewBC);
  }
  const marginIfHitTP = targetPrice > 0 ? ((targetPrice - totalRaw) / targetPrice) * 100 : null;
  const p = costing.pricing ?? {};
  const mode = p.mode === 'margin' ? 'margin' : 'markup';
  const rawValue = Math.max(0, toNum(p.value));
  // A margin of 100%+ would need infinite price; cap just below it.
  const value = mode === 'margin' ? Math.min(rawValue, 99.99) : rawValue;

  const listPrice = round2(
    mode === 'markup' ? totalCost * (1 + value / 100) : totalCost / (1 - value / 100),
  );

  const discountType = p.discountType === 'flat' ? 'flat' : 'percent';
  const discountInput = Math.max(0, toNum(p.discount));
  const discountAmount =
    discountType === 'percent'
      ? round2((listPrice * clamp(discountInput, 0, 100)) / 100)
      : round2(Math.min(discountInput, listPrice));

  const netPrice = round2(listPrice - discountAmount);
  const taxRate = Math.max(0, toNum(p.taxRate));
  const taxAmount = round2((netPrice * taxRate) / 100);
  const grandTotal = round2(netPrice + taxAmount);

  const netProfit = round2(netPrice - totalCost);
  const effectiveMargin = netPrice > 0 ? (netProfit / netPrice) * 100 : 0;
  const effectiveMarkup = totalCost > 0 ? (netProfit / totalCost) * 100 : 0;

  const per = (n) => round2(n / batch);

  return {
    batch,
    foamMatlPrice,
    cartonMatlPrice,
    othersMatlPrice,
    cartonWIn,
    cartonLIn,
    cartonRollIn,
    cartonSqFt,
    specMaterials,
    lineMaterials,
    materials,
    labor,
    consumables,
    safetyFactor,
    safetyFactorPct,
    othersPct,
    othersCostResolved,
    overheadSpecResolved,
    othersSpecTotal,
    lineOverhead,
    overhead,
    totalCost,
    costPerUnit,
    targetPrice,
    tpProfit,
    tpIncomeTax,
    tpNewBC,
    marginIfHitTP,
    remainingMarginIfHitTP,
    toolingTotalMm: tooling.totalMm,
    toolingAuto: tooling.auto,
    toolingCostResolved,
    formulaErrors: errors,
    mode,
    pricingValue: value,
    equivalentMargin: mode === 'markup' ? markupToMargin(value) : value,
    equivalentMarkup: mode === 'margin' ? marginToMarkup(value) : value,
    listPrice,
    listPricePerUnit: per(listPrice),
    discountAmount,
    discountPerUnit: per(discountAmount),
    netPrice,
    netPricePerUnit: per(netPrice),
    taxRate,
    taxAmount,
    taxPerUnit: per(taxAmount),
    grandTotal,
    grandTotalPerUnit: per(grandTotal),
    netProfit,
    netProfitPerUnit: per(netProfit),
    effectiveMargin,
    effectiveMarkup,
  };
}