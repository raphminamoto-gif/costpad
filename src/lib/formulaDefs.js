/**
 * Every formula the app uses lives here as plain text, so it can be edited on
 * the "Formulas" screen. The defaults reproduce the Mina Moto Excel workbook
 * (sheets "70 X 180 + 15" and "RSC CAL") cell-for-cell.
 */

export const DEFAULT_CONSTANTS = {
  mmPerInch: 25.4, // P4 = I12/25.4
  sqInPerSqFt: 144, // Q7 = P7/144
  incomeTaxPct: 30, // Q22 = Q21*0.3
  toolingRate: 28.75, // G48 = G47*28.75   (per inch of die-cut blade)
  trim: 7, // RSC CAL: E8 = L+7, F8 = W+7
  glue: 40, // RSC CAL: D8 = 40  (glue flap)
};

export const CONSTANT_DEFS = [
  { key: 'mmPerInch', label: 'Millimetres per inch', hint: 'Excel P4 / P6: =I12/25.4' },
  { key: 'sqInPerSqFt', label: 'Square inches per sq.ft', hint: 'Excel Q7: =P7/144' },
  { key: 'incomeTaxPct', label: 'Income tax % (target-price check)', hint: 'Excel Q22: =Q21*0.3' },
  { key: 'toolingRate', label: 'Tooling rate per inch of blade', hint: 'Excel G48: =G47*28.75' },
  { key: 'trim', label: 'RSC trim allowance (mm)', hint: 'RSC CAL E8/F8: L+7, W+7' },
  { key: 'glue', label: 'RSC glue flap (mm)', hint: 'RSC CAL D8: 40' },
];

export const FORMULA_DEFS = [
  {
    key: 'cartonRollW',
    group: 'Material price (row 8)',
    label: 'Carton – Auto Roll W (Q4)',
    excel: 'Q4 (auto when blank): whole number of W_in + 2 (e.g. 28.54 → 30, 70.87 → 72)',
    vars: ['W_mm', 'W_in'],
    varHelp: 'Used whenever Roll W (Q4) is left blank; type a number in Q4 to override',
    default: 'floor(W_in) + 2',
  },
  {
    key: 'cartonPrice',
    group: 'Material price (row 8)',
    label: 'Carton – Matl Price',
    excel: 'G17 = (Q7 × Buying Price) ÷ Outs, Q7 = (P6 × Q4) ÷ 144',
    vars: ['W_mm', 'L_mm', 'W_in', 'L_in', 'roll', 'price', 'outs'],
    varHelp: 'roll = Carton Roll W if entered, otherwise W_in',
    default: '(roll * L_in / sqInPerSqFt * price) / outs',
  },
  {
    key: 'foamPrice',
    group: 'Material price (row 8)',
    label: 'Foam – Matl Price',
    excel: 'B17 = B13 × B15',
    vars: ['price', 'outs'],
    default: 'price * outs',
  },
  {
    key: 'othersPrice',
    group: 'Material price (row 8)',
    label: 'Others – Matl Price',
    excel: 'L17 = L13 ÷ L15',
    vars: ['price', 'outs'],
    default: 'price / outs',
  },
  {
    key: 'safetyFactor',
    group: 'Others block',
    label: 'Safety factor',
    excel: 'L22 = G17 × 0.12',
    vars: ['cartonMatl', 'totalMatl', 'safetyPct'],
    varHelp: 'safetyPct is the % typed in the Safety Factor % box (default 12)',
    default: 'cartonMatl * safetyPct / 100',
  },
  {
    key: 'othersCost',
    group: 'Others block',
    label: 'Others',
    excel: 'L23 = SUM(B17:O17) × 0.12',
    vars: ['cartonMatl', 'totalMatl', 'othersPct'],
    varHelp: 'othersPct is the % typed in the Others % box (default 12)',
    default: 'totalMatl * othersPct / 100',
  },
  {
    key: 'tpProfit',
    group: 'Target price check',
    label: 'Profit at target price',
    excel: 'Q21 = Q20 − B28',
    vars: ['tp', 'bc'],
    default: 'tp - bc',
  },
  {
    key: 'tpTax',
    group: 'Target price check',
    label: 'Income tax',
    excel: 'Q22 = Q21 × 0.3',
    vars: ['profit', 'tp', 'bc', 'incomeTaxPct'],
    default: 'profit * incomeTaxPct / 100',
  },
  {
    key: 'tpNewBc',
    group: 'Target price check',
    label: 'New BC (base cost + tax)',
    excel: 'Q23 = B28 + Q22',
    vars: ['bc', 'tax', 'profit', 'tp'],
    default: 'bc + tax',
  },
  {
    key: 'tpMargin',
    group: 'Target price check',
    label: 'Remaining margin  (= MARGIN IF HIT TP)  in %',
    excel: 'Q24 = (Q20 − Q23) ÷ Q20  →  I28',
    vars: ['tp', 'newBc', 'bc', 'profit', 'tax'],
    default: '(tp - newBc) / tp * 100',
  },
  {
    key: 'tooling',
    group: 'Tooling (die-cut blade)',
    label: 'Tooling cost',
    excel: 'G48 = (G46 ÷ 25.4) × 28.75',
    vars: ['totalMm'],
    default: 'totalMm / mmPerInch * toolingRate',
  },
  {
    key: 'rscSheetW',
    group: 'RSC box → board size',
    label: 'Board width (single out)',
    excel: 'RSC CAL B7 = (F8÷2+10) + (C5+28) + (F8÷2+10)',
    vars: ['L', 'W', 'H', 'trim', 'glue'],
    varHelp: 'L, W, H = inside box size in mm',
    default: '(W + trim) + 20 + (H + 28)',
  },
  {
    key: 'rscSheetL',
    group: 'RSC box → board size',
    label: 'Board length',
    excel: 'RSC CAL C7 = D8 + E8 + F8 + G8 + H8',
    vars: ['L', 'W', 'H', 'trim', 'glue'],
    default: 'glue + (L + trim) + (W + trim) + (L + trim) + (W + trim - 2)',
  },
  {
    key: 'rscMultiOut',
    group: 'RSC box → board size',
    label: 'Board width for N outs (+10 mm feeding per extra out)',
    excel: 'RSC CAL B8:B10 = (B7×n) + 10×(n−1)',
    vars: ['sheetW', 'outs'],
    default: 'sheetW * outs + 10 * (outs - 1)',
  },
];

export const DEFAULT_EXPRS = Object.fromEntries(FORMULA_DEFS.map((d) => [d.key, d.default]));

export const DEFAULT_FORMULAS = {
  constants: { ...DEFAULT_CONSTANTS },
  exprs: { ...DEFAULT_EXPRS },
};

/** Merge saved (possibly partial / older) formulas over the Excel defaults. */
export const resolveFormulas = (saved) => ({
  constants: { ...DEFAULT_CONSTANTS, ...(saved?.constants ?? {}) },
  exprs: { ...DEFAULT_EXPRS, ...(saved?.exprs ?? {}) },
});
