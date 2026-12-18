import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCosting, computeRscBoard, computeTooling, lineTotal, round2, markupToMargin, marginToMarkup } from '../src/lib/calc.js';
import { evalCellInput, evaluate } from '../src/lib/formula.js';
import { resolveFormulas } from '../src/lib/formulaDefs.js';
import { mergeBundles } from '../src/lib/sync.js';
import { createHistory, recordHistory, stepRedo, stepUndo } from '../src/lib/history.js';
import { hashPasscode } from '../src/lib/passcode.js';
import { buildCsv } from '../src/lib/csv.js';
import { duplicateCosting, newCosting } from '../src/lib/factories.js';

const base = (over = {}) => ({
  batchSize: 10,
  materials: [
    { id: 'm1', name: 'Board', qty: '3', unit: 'kg', unitCost: '12.5' }, // 37.50
    { id: 'm2', name: 'Ink', qty: 2, unit: 'kg', unitCost: 100.25 }, // 200.50
  ],
  labor: [{ id: 'l1', name: 'Operator', qty: 8, unit: 'hrs', unitCost: 95 }], // 760
  overhead: [
    { id: 'o1', name: 'Power', cost: '500' },
    { id: 'o2', name: 'Delivery', cost: 2.0 },
  ], // 502
  pricing: { mode: 'markup', value: 25, discountType: 'percent', discount: 0, taxRate: 12 },
  ...over,
});

test('rounding', () => {
  assert.equal(round2(1.005), 1.01);
  assert.equal(round2(2.675), 2.68);
  assert.equal(round2(-1.005), -1.01);
  assert.equal(round2(0.1 + 0.2), 0.3);
  assert.equal(round2(NaN), 0);
});

test('line subtotal', () => {
  assert.equal(lineTotal(3, 12.5), 37.5);
  assert.equal(lineTotal('', '5'), 0);
  assert.equal(lineTotal('abc', 5), 0);
  assert.equal(lineTotal(0.333, 3), 1); // 0.999 → 1.00
});

test('category subtotals, total cost, cost per unit', () => {
  const r = computeCosting(base());
  assert.equal(r.materials, 238);
  assert.equal(r.labor, 760);
  assert.equal(r.overhead, 502);
  assert.equal(r.totalCost, 1500);
  assert.equal(r.costPerUnit, 150);
});

test('batch size 0 / blank falls back to 1', () => {
  assert.equal(computeCosting(base({ batchSize: 0 })).costPerUnit, 1500);
  assert.equal(computeCosting(base({ batchSize: '' })).batch, 1);
});

test('markup: 25% on 1500', () => {
  const r = computeCosting(base());
  assert.equal(r.listPrice, 1875);
  assert.equal(r.netPrice, 1875);
  assert.equal(r.taxAmount, 225);
  assert.equal(r.grandTotal, 2100);
  assert.equal(r.netProfit, 375);
  assert.equal(r.netProfitPerUnit, 37.5);
  assert.equal(r.netPricePerUnit, 187.5);
  assert.equal(r.grandTotalPerUnit, 210);
  assert.ok(Math.abs(r.equivalentMargin - 20) < 1e-9);
});

test('margin: 20% target margin == 25% markup; 30% margin differs from 30% markup', () => {
  const m20 = computeCosting(base({ pricing: { mode: 'margin', value: 20, taxRate: 0 } }));
  assert.equal(m20.listPrice, 1875);
  assert.equal(m20.netProfit, 375);
  assert.ok(Math.abs(m20.effectiveMargin - 20) < 1e-9);
  assert.ok(Math.abs(m20.equivalentMarkup - 25) < 1e-9);

  const m30 = computeCosting(base({ pricing: { mode: 'margin', value: 30, taxRate: 0 } }));
  assert.equal(m30.listPrice, 2142.86); // 1500 / 0.7
  const k30 = computeCosting(base({ pricing: { mode: 'markup', value: 30, taxRate: 0 } }));
  assert.equal(k30.listPrice, 1950); // 1500 × 1.3
});

test('margin ≥ 100% is capped, not Infinity', () => {
  const r = computeCosting(base({ pricing: { mode: 'margin', value: 150, taxRate: 0 } }));
  assert.ok(Number.isFinite(r.listPrice));
  assert.equal(r.pricingValue, 99.99);
});

test('conversions', () => {
  assert.ok(Math.abs(markupToMargin(100) - 50) < 1e-9);
  assert.ok(Math.abs(marginToMarkup(50) - 100) < 1e-9);
});

test('percent discount applies before VAT; profit uses discounted price', () => {
  const r = computeCosting(
    base({ pricing: { mode: 'markup', value: 25, discountType: 'percent', discount: 10, taxRate: 12 } }),
  );
  assert.equal(r.listPrice, 1875);
  assert.equal(r.discountAmount, 187.5);
  assert.equal(r.netPrice, 1687.5);
  assert.equal(r.taxAmount, 202.5);
  assert.equal(r.grandTotal, 1890);
  assert.equal(r.netProfit, 187.5);
  assert.equal(r.discountPerUnit, 18.75);
});

test('flat discount, capped at list price; percent capped at 100', () => {
  const flat = computeCosting(
    base({ pricing: { mode: 'markup', value: 25, discountType: 'flat', discount: 375, taxRate: 12 } }),
  );
  assert.equal(flat.netPrice, 1500);
  assert.equal(flat.netProfit, 0);
  assert.equal(flat.taxAmount, 180);

  const huge = computeCosting(
    base({ pricing: { mode: 'markup', value: 25, discountType: 'flat', discount: 99999, taxRate: 12 } }),
  );
  assert.equal(huge.netPrice, 0);
  assert.equal(huge.grandTotal, 0);
  assert.equal(huge.netProfit, -1500);

  const pct = computeCosting(
    base({ pricing: { mode: 'markup', value: 25, discountType: 'percent', discount: 500, taxRate: 0 } }),
  );
  assert.equal(pct.netPrice, 0);
});

test('zero-cost costing never produces NaN', () => {
  const r = computeCosting({ batchSize: 1, materials: [], labor: [], overhead: [], pricing: {} });
  for (const [k, v] of Object.entries(r)) {
    if (k === 'formulaErrors') assert.ok(v && typeof v === 'object');
    else assert.ok(v === null || Number.isFinite(v) || typeof v === 'string', `${k}: ${String(v)}`);
  }
});

test('CSV: escaping, sorting, column alignment, totals and quote mode', () => {
  const c = base();
  c.title = 'Box, "Premium"';
  c.materials[0].name = 'Kraft, 150gsm';
  const csv = buildCsv(c);
  assert.match(csv, /"Box, ""Premium"""/);
  assert.match(csv, /Materials,"Kraft, 150gsm",3,kg,12\.50,37\.50/);
  // Sorted by subtotal descending: Ink (200.50) appears before Kraft (37.50)
  assert.ok(csv.indexOf('Materials,Ink,2,kg,100.25,200.50') < csv.indexOf('Materials,"Kraft, 150gsm"'));
  assert.match(csv, /Cost,Total Production Cost,,,1500\.00,150\.00/);
  assert.match(csv, /Profit,Estimated Net Profit,,,375\.00,37\.50/);
  assert.match(csv, /Pricing,Total Amount Due \(Incl\. VAT\),,,2100\.00,210\.00/);

  const quote = buildCsv(c, { hideProfit: true, showItems: false });
  assert.doesNotMatch(quote, /profit|Markup|margin|production cost/i);
  assert.match(quote, /Pricing,Total Amount Due \(Incl\. VAT\),,,2100\.00,210\.00/);
});

test('duplicate creates new ids and leaves original untouched', () => {
  const c = newCosting();
  c.title = 'Template';
  c.materials[0].name = 'X';
  const d = duplicateCosting(c);
  assert.notEqual(d.id, c.id);
  assert.notEqual(d.materials[0].id, c.materials[0].id);
  assert.equal(d.materials[0].name, 'X');
  assert.equal(d.title, 'Template (Copy)');
  d.materials[0].name = 'Y';
  assert.equal(c.materials[0].name, 'X');
});

test('costing breakdown form specs: materialSpecs + consumables + othersSpec + safety factor + target price', () => {
  const r = computeCosting({
    batchSize: 100,
    materialSpecs: {
      foam: { matlPrice: '' },
      carton: { matlPrice: 0.73 },
      others: { matlPrice: '' },
    },
    materials: [],
    labor: [
      { id: '1', name: 'creasing', qty: 1, unit: 'pcs', unitCost: 0.11 },
      { id: '2', name: 'clapper', qty: 1, unit: 'pcs', unitCost: 0.32 },
      { id: '3', name: 'Packing', qty: 1, unit: 'pcs', unitCost: 0.15 },
    ],
    consumables: [
      { id: 'c1', name: 'INK', charge: 0.25, totalArea: '10' },
    ],
    othersSpec: {
      bladeMold: '',
      overhead: 15.0,
      overheadFreq: '',
      safetyFactorPct: 10,
      safetyFactorManual: '',
      othersCost: 0.06,
    },
    overhead: [],
    targetPrice: 20,
    pricing: { mode: 'margin', value: 27, discountType: 'percent', discount: 0, taxRate: 12 },
  });
  assert.equal(r.cartonMatlPrice, 0.73);
  assert.equal(r.materials, 0.73);
  assert.equal(r.labor, 0.58);
  assert.equal(r.consumables, 0.25);
  assert.equal(r.safetyFactor, 0.07); // 10% of 0.73
  assert.equal(r.overhead, 15.13); // 15.00 + 0.07 + 0.06
  assert.equal(r.totalCost, 16.69); // 0.73 + 0.58 + 0.25 + 15.13
  assert.ok(Math.abs(r.marginIfHitTP - ((20 - 16.693) / 20) * 100) < 1e-9);
});

test('workbook formulas: Carton W×L/sqft, Foam × outs, Others ÷ outs, 3% safety + 7% others, 30% income tax', () => {
  // Matches sheet "70 X 180 + 15" screenshot: 725×2016mm, 30" roll, ₱5.00/sqft, 1 out → ₱82.68
  const r1 = computeCosting({
    batchSize: 500,
    materialSpecs: {
      foam: { buyingPrice: 0, outs: 1, matlPrice: '' },
      carton: { matlSizeW: 725, matlSizeL: 2016, rollWidthIn: 30, buyingPrice: 5.0, outs: 1, matlPrice: '' },
      others: { buyingPrice: 0, outs: 1, matlPrice: '' },
    },
    materials: [],
    labor: [
      { id: '1', name: 'creaser', qty: 1, unit: 'pcs', unitCost: 0.35 },
      { id: '2', name: 'slotting', qty: 1, unit: 'pcs', unitCost: 0.70 },
      { id: '3', name: 'gluing', qty: 1, unit: 'pcs', unitCost: 0.45 },
      { id: '4', name: 'Packing', qty: 1, unit: 'pcs', unitCost: 0.10 },
    ],
    consumables: [{ id: 'c1', name: 'GLUE', charge: 0.38, totalArea: '' }],
    othersSpec: { bladeMold: '', overhead: '', safetyFactorPct: 3, safetyFactorManual: '', othersPct: 7, othersCost: '' },
    overhead: [],
    targetPrice: 210,
    pricing: { mode: 'markup', value: 17, discountType: 'percent', discount: 0, taxRate: 12 },
  });
  assert.equal(r1.cartonMatlPrice, 82.68);
  assert.equal(r1.labor, 1.60);
  assert.equal(r1.consumables, 0.38);
  assert.equal(r1.safetyFactor, 2.48); // 3% of 82.68
  assert.equal(r1.othersCostResolved, 5.79); // 7% of 82.68
  assert.equal(r1.overhead, 8.27);
  assert.equal(r1.totalCost, 92.92); // exact Excel B28 unrounded sum: 82.677165 + 1.60 + 0.38 + 2.480315 + 5.787402 = 92.92488 → 92.92
  // 30% income tax check on Target Price 210: profit 117.08, tax 35.12, newBC 128.05, remainingMargin 39.02%
  assert.equal(r1.tpIncomeTax, 35.12);
  assert.equal(r1.tpNewBC, 128.05);
  assert.ok(Math.abs(r1.remainingMarginIfHitTP - 39.0247) < 0.01);

  // Matches sheet "70 X 180 + 15 (2)": 1800×2400mm, 72" roll, ₱3.54/sqft, 1 out → ₱167.24
  const r2 = computeCosting({
    batchSize: 500,
    materialSpecs: {
      foam: { buyingPrice: 12, outs: 2, matlPrice: '' }, // 12 × 2 = 24
      carton: { matlSizeW: 1800, matlSizeL: 2400, rollWidthIn: 72, buyingPrice: 3.54, outs: 1, matlPrice: '' },
      others: { buyingPrice: 100, outs: 4, matlPrice: '' }, // 100 ÷ 4 = 25
    },
    materials: [],
    labor: [],
    consumables: [],
    othersSpec: { safetyFactorPct: 3, othersPct: 7 },
    overhead: [],
    pricing: {},
  });
  assert.equal(r2.foamMatlPrice, 24);
  assert.equal(r2.cartonMatlPrice, 167.24);
  assert.equal(r2.othersMatlPrice, 25);
  assert.equal(r2.safetyFactor, 5.02); // 3% of 167.24

  // Auto Roll W (Q4 blank): floor(W_in) + 2 → 725mm (28.54") → 30, 1800mm (70.87") → 72, 900mm (35.43") → 37
  const a1 = computeCosting({ materialSpecs: { carton: { matlSizeW: 725, matlSizeL: 2016, rollWidthIn: '', buyingPrice: 5, outs: 1 } } });
  const a2 = computeCosting({ materialSpecs: { carton: { matlSizeW: 1800, matlSizeL: 2400, rollWidthIn: '', buyingPrice: 3.54, outs: 1 } } });
  const a3 = computeCosting({ materialSpecs: { carton: { matlSizeW: 900, matlSizeL: 1200, rollWidthIn: '', buyingPrice: 4, outs: 1 } } });
  assert.equal(a1.cartonRollIn, 30);
  assert.equal(a1.cartonMatlPrice, 82.68);
  assert.equal(a2.cartonRollIn, 72);
  assert.equal(a2.cartonMatlPrice, 167.24);
  assert.equal(a3.cartonRollIn, 37);

  // Default Safety Factor & Others = 12%: 47.24 × 0.12 = 5.67
  const o12 = computeCosting({
    materialSpecs: { carton: { matlPrice: 47.24 } },
    othersSpec: { safetyFactorPct: '', othersPct: '' },
  });
  assert.equal(o12.safetyFactorPct, 12);
  assert.equal(o12.safetyFactor, 5.67);
  assert.equal(o12.othersPct, 12);
  assert.equal(o12.othersCostResolved, 5.67);

  // Trucking Overhead route (+1000 rates) automatically divided by MOQ
  const t500 = computeCosting({
    batchSize: 500,
    othersSpec: { overheadRoute: 'trk-fpip', overheadRate: 5000, overhead: '' },
  });
  assert.equal(t500.overheadSpecResolved, 10); // 5000 ÷ 500
  const t1000 = computeCosting({
    batchSize: 1000,
    othersSpec: { overheadRoute: 'trk-fpip', overheadRate: 5000, overhead: '' },
  });
  assert.equal(t1000.overheadSpecResolved, 5); // 5000 ÷ 1000
});

test('formula engine, cell input, RSC board calculator, tooling calculator, and custom formula overrides', () => {
  assert.equal(evaluate('(2 + 3) * 4 ^ 2', {}).value, 80);
  assert.equal(evaluate('ceilTo(28.54, 1)', {}).value, 29);
  assert.equal(evaluate('ceilTo(29, 2)', {}).value, 30);
  assert.equal(evalCellInput('=105/300'), 0.35);
  assert.equal(evalCellInput('=10+'), null);

  // RSC CAL: 535 × 440 × 230 → sheet 725 × 2016, multi-outs 1460 / 2195 / 2930
  const rsc = computeRscBoard({ L: 535, W: 440, H: 230 });
  assert.equal(rsc.sheetW, 725);
  assert.equal(rsc.sheetL, 2016);
  assert.equal(rsc.multi[0].width, 1460);
  assert.equal(rsc.multi[1].width, 2195);
  assert.equal(rsc.multi[2].width, 2930);

  // Die-cut blade tooling: 382×4 + 331×4 = 2852 mm → (2852/25.4)*28.75 = 3228.15
  const tool = computeTooling([
    { id: '1', label: 'A', size: 382, qty: 4 },
    { id: '2', label: 'B', size: 331, qty: 4 },
  ]);
  assert.equal(tool.totalMm, 2852);
  assert.equal(tool.auto, 3228.15);

  // Custom formula override: change incomeTaxPct to 20% and cartonPrice to flat price * 10
  const custom = resolveFormulas({
    constants: { incomeTaxPct: 20 },
    exprs: { cartonPrice: 'price * 10' },
  });
  const rc = computeCosting({
    batchSize: 100,
    materialSpecs: { carton: { matlSizeW: 500, matlSizeL: 500, buyingPrice: 5, outs: 1 } },
    materials: [],
    labor: [],
    consumables: [],
    othersSpec: { safetyFactorPct: 0, othersPct: 0 },
    overhead: [],
    targetPrice: 100,
    pricing: {},
  }, custom);
  assert.equal(rc.cartonMatlPrice, 50);
  assert.equal(rc.tpIncomeTax, 10); // (100 - 50) * 0.2
  assert.equal(rc.remainingMarginIfHitTP, 40); // (100 - 60) / 100
});

test('cloud sync mergeBundles: Smart Merge, Two-Way Sync with removals, Push overwrite, Pull overwrite', () => {
  const local = {
    costings: [
      { id: 'c1', title: 'Local Newer', updatedAt: '2026-12-10T10:00:00Z' },
      { id: 'c2', title: 'Only Local', updatedAt: '2026-12-10T09:00:00Z' },
    ],
    clients: [{ id: 'cli1', companyName: 'A', updatedAt: '2026-12-10T08:00:00Z' }],
    library: [],
    descriptions: [],
    settings: { currency: 'PHP', updatedAt: '2026-12-10T10:00:00Z' },
    tombstones: { costings: { c3: '2026-12-10T12:00:00Z' }, clients: {}, library: {}, descriptions: {} },
  };
  const remote = {
    costings: [
      { id: 'c1', title: 'Remote Older', updatedAt: '2026-12-10T08:00:00Z' },
      { id: 'c3', title: 'Deleted On Local', updatedAt: '2026-12-10T07:00:00Z' },
      { id: 'c4', title: 'Only Remote', updatedAt: '2026-12-10T11:00:00Z' },
    ],
    clients: [{ id: 'cli2', companyName: 'B', updatedAt: '2026-12-10T09:00:00Z' }],
    library: [],
    descriptions: [],
    settings: { currency: 'USD', updatedAt: '2026-12-10T08:00:00Z' },
    tombstones: { costings: {}, clients: {}, library: {}, descriptions: {} },
  };

  // 1. Smart Merge (never deletes c3)
  const m = mergeBundles(local, remote, 'merge').nextLocal;
  assert.equal(m.costings.length, 4);
  assert.equal(m.costings.find((x) => x.id === 'c1').title, 'Local Newer');
  assert.equal(m.clients.length, 2);
  assert.equal(m.settings.currency, 'PHP');

  // 2. Two-Way Sync with removals (c3 removed because tombstone > updatedAt)
  const md = mergeBundles(local, remote, 'merge_with_deletes').nextLocal;
  assert.equal(md.costings.length, 3);
  assert.equal(md.costings.find((x) => x.id === 'c3'), undefined);
  assert.ok(md.costings.find((x) => x.id === 'c4'));

  // 3. Push (overwrite cloud with local)
  const pushed = mergeBundles(local, remote, 'push').nextRemote;
  assert.equal(pushed.costings.length, 2);
  assert.equal(pushed.clients.length, 1);

  // 4. Pull (overwrite local with remote)
  const pulled = mergeBundles(local, remote, 'pull').nextLocal;
  assert.equal(pulled.costings.length, 3);
  assert.equal(pulled.costings.find((x) => x.id === 'c1').title, 'Remote Older');
});

test('undo/redo history stack: burst coalescing, undo, redo, and clearing redo on new edit', () => {
  let h = createHistory();
  // Typing burst: '5' -> '53' -> '535' within 650ms groups into 1 undo step
  h = recordHistory(h, { v: '' }, 1000);
  h = recordHistory(h, { v: '5' }, 1150);
  h = recordHistory(h, { v: '53' }, 1300);
  assert.equal(h.past.length, 1);
  assert.equal(h.past[0].v, '');

  // Pause > 650ms starts a second undo step
  h = recordHistory(h, { v: '535' }, 2500);
  assert.equal(h.past.length, 2);

  // Undo back to '535', then to ''
  const u1 = stepUndo(h, { v: '535-box' });
  assert.equal(u1.changed, true);
  assert.equal(u1.state.v, '535');
  const u2 = stepUndo(u1.history, u1.state);
  assert.equal(u2.state.v, '');
  const u3 = stepUndo(u2.history, u2.state);
  assert.equal(u3.changed, false);

  // Redo forward to '535'
  const r1 = stepRedo(u2.history, u2.state);
  assert.equal(r1.changed, true);
  assert.equal(r1.state.v, '535');

  // New edit clears redo stack
  const afterEdit = recordHistory(r1.history, r1.state, 4000);
  assert.equal(afterEdit.future.length, 0);
});

test('mobile passcode hashing is deterministic and distinguishes PINs', async () => {
  const h1 = await hashPasscode('1234');
  const h2 = await hashPasscode('1234');
  const h3 = await hashPasscode('4321');
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.ok(!h1.includes('1234'));
});
