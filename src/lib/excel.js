import { computeCosting, lineTotal, toNum } from './calc.js';
import { isBlankRow } from './factories.js';
import { symbolFor } from './format.js';
import logoUrl from '../assets/logo.png';

const fmtLongDate = (val) => {
  if (!val) return '';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(val) ? new Date(`${val}T00:00:00`) : new Date(val);
  return Number.isNaN(d.getTime())
    ? val
    : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: '2-digit' });
};

const THIN = { style: 'thin', color: { argb: 'FF0F172A' } };
const MED = { style: 'medium', color: { argb: 'FF0F172A' } };
const AMBER_BORDER = { style: 'medium', color: { argb: 'FFFBBF24' } };
const ALL_THIN = { top: THIN, left: THIN, bottom: THIN, right: THIN };
const HDR_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0F2FE' } };
const GRAY_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE7E5E4' } };
const TAN_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDDD9C4' } };
const DARK_GRAY_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFA6A6A6' } };
const AMBER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
const GREEN_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };

const fCell = (formula, result) => ({ formula, result });

const styleRange = (ws, r1, c1, r2, c2, { border, fill, font, alignment, numFmt } = {}) => {
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      const cell = ws.getCell(r, c);
      if (border) cell.border = border;
      if (fill) cell.fill = fill;
      if (font) cell.font = { ...(cell.font ?? {}), ...font };
      if (alignment) cell.alignment = { ...(cell.alignment ?? {}), ...alignment };
      if (numFmt) cell.numFmt = numFmt;
    }
  }
};

async function fetchLogoBuffer() {
  try {
    const res = await fetch(logoUrl);
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

/**
 * Generate a styled, pre-sized, print-ready Excel (.xlsx) workbook that matches
 * the Costing Breakdown Form (or Client Quotation when hideProfit is true).
 */
export async function downloadExcel(costing, { settings, hideProfit = false, formulas } = {}) {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = settings?.companyName || 'CostPad';
  wb.created = new Date();

  const r = computeCosting(costing, formulas);
  const symbol = symbolFor(settings?.currency || 'PHP');
  const moneyFmt = `"${symbol}"#,##0.00;-"${symbol}"#,##0.00;"${symbol}" "-"`;
  const pctFmt = '0.00%';

  const ws = wb.addWorksheet(hideProfit ? 'Quotation' : 'Costing Breakdown', {
    views: [{ showGridLines: false }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      margins: { left: 0.35, right: 0.35, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });

  // 8-column printable grid (A–H) + spacer (I) + non-printing Formula Panel (J–K)
  ws.columns = [
    { width: 22 }, // A
    { width: 16 }, // B
    { width: 22 }, // C
    { width: 13 }, // D
    { width: 13 }, // E
    { width: 20 }, // F
    { width: 16 }, // G
    { width: 16 }, // H
    { width: 3 },  // I (spacer outside print area)
    { width: 18 }, // J (Formula Panel col 1 — matches Excel col P)
    { width: 16 }, // K (Formula Panel col 2 — matches Excel col Q)
  ];

  // Embed company logo in top-left (A1:B2)
  const logoBuf = await fetchLogoBuffer();
  if (logoBuf) {
    const imgId = wb.addImage({ buffer: logoBuf, extension: 'png' });
    ws.addImage(imgId, {
      tl: { col: 0, row: 0 },
      ext: { width: 210, height: 42 },
    });
  } else {
    ws.mergeCells('A1:B2');
    ws.getCell('A1').value = settings?.companyName || 'MINA MOTO PACKAGING CORPORATION';
    ws.getCell('A1').font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF065F46' } };
    ws.getCell('A1').alignment = { vertical: 'middle', wrapText: true };
  }

  ws.getRow(1).height = 22;
  ws.getRow(2).height = 20;

  if (hideProfit) {
    // ---- Clean Client Quotation Sheet ----
    ws.mergeCells('C1:H2');
    ws.getCell('C1').value = 'QUOTATION';
    ws.getCell('C1').font = { name: 'Calibri', size: 16, bold: true };
    ws.getCell('C1').alignment = { horizontal: 'right', vertical: 'middle' };

    let row = 4;
    const meta = [
      ['Customer / Client:', costing.client || '', 'Date:', fmtLongDate(costing.date)],
      ['Item Description:', costing.title || 'Untitled costing', 'Part Number:', costing.partNumber || ''],
      ['Location:', costing.location || '', 'Quantity / MOQ:', r.batch],
    ];
    meta.forEach(([k1, v1, k2, v2]) => {
      ws.getCell(row, 1).value = k1;
      ws.mergeCells(row, 2, row, 4);
      ws.getCell(row, 2).value = v1;
      ws.getCell(row, 5).value = k2;
      ws.mergeCells(row, 6, row, 8);
      ws.getCell(row, 6).value = v2;
      styleRange(ws, row, 1, row, 8, { border: ALL_THIN, font: { name: 'Calibri', size: 10 }, alignment: { vertical: 'middle', wrapText: true } });
      ws.getCell(row, 1).font = { name: 'Calibri', size: 10, bold: true };
      ws.getCell(row, 5).font = { name: 'Calibri', size: 10, bold: true };
      ws.getRow(row).height = 20;
      row++;
    });

    row += 1;
    ws.mergeCells(row, 1, row, 5);
    ws.getCell(row, 1).value = 'DESCRIPTION';
    ws.mergeCells(row, 6, row, 7);
    ws.getCell(row, 6).value = 'TOTAL';
    ws.getCell(row, 8).value = 'PER UNIT';
    styleRange(ws, row, 1, row, 8, {
      border: ALL_THIN,
      fill: HDR_FILL,
      font: { name: 'Calibri', size: 10, bold: true },
      alignment: { horizontal: 'center', vertical: 'middle' },
    });
    ws.getRow(row).height = 22;
    row++;

    const quoteRows = [
      ['Price', r.listPrice, r.listPricePerUnit, false],
      ...(r.discountAmount > 0 ? [['Discount', -r.discountAmount, -r.discountPerUnit, false]] : []),
      ['Selling Price (Excl. VAT)', r.netPrice, r.netPricePerUnit, true],
      [`VAT (${r.taxRate.toFixed(2)}%)`, r.taxAmount, r.taxPerUnit, false],
      ['Total Amount Due (Incl. VAT)', r.grandTotal, r.grandTotalPerUnit, true],
    ];
    quoteRows.forEach(([label, tot, unit, bold]) => {
      ws.mergeCells(row, 1, row, 5);
      ws.getCell(row, 1).value = label;
      ws.mergeCells(row, 6, row, 7);
      ws.getCell(row, 6).value = tot;
      ws.getCell(row, 8).value = unit;
      styleRange(ws, row, 1, row, 8, {
        border: ALL_THIN,
        fill: bold ? HDR_FILL : undefined,
        font: { name: 'Calibri', size: 10, bold },
        alignment: { vertical: 'middle' },
      });
      ws.getCell(row, 6).numFmt = moneyFmt;
      ws.getCell(row, 6).alignment = { horizontal: 'right', vertical: 'middle' };
      ws.getCell(row, 8).numFmt = moneyFmt;
      ws.getCell(row, 8).alignment = { horizontal: 'right', vertical: 'middle' };
      ws.getRow(row).height = 20;
      row++;
    });

    if (costing.notes) {
      row += 1;
      ws.mergeCells(row, 1, row, 8);
      ws.getCell(row, 1).value = `Notes: ${costing.notes}`;
      ws.getCell(row, 1).font = { name: 'Calibri', size: 9.5, italic: true };
      ws.getCell(row, 1).alignment = { wrapText: true };
    }
  } else {
    // ---- Full Costing Breakdown Form (Matches EFO01-01A Layout) ----
    const types = costing.materialTypes ?? { foam: false, carton: true, others: false };
    const specs = costing.materialSpecs ?? { foam: {}, carton: {}, others: {} };
    const os = costing.othersSpec ?? {};
    const opts = costing.printOptions ?? { showSuggestedMargin: true, showDocControl: true, showSignatories: true };

    ws.mergeCells('C1:E2');
    ws.getCell('C1').value = costing.formTitle || 'COSTING BREAKDOWN FORM';
    ws.getCell('C1').font = { name: 'Calibri', size: 13, bold: true };
    ws.getCell('C1').alignment = { horizontal: 'center', vertical: 'middle' };

    ws.mergeCells('F1:H2');
    ws.getCell('F1').value = `${types.foam ? '☑' : '☐'} Foam     ${types.carton ? '☑' : '☐'} Carton     ${types.others ? '☑' : '☐'} OTHERS`;
    ws.getCell('F1').font = { name: 'Calibri', size: 10, bold: true };
    ws.getCell('F1').alignment = { horizontal: 'right', vertical: 'middle' };

    // Row 4: RFQ # & DATE
    let row = 4;
    ws.getCell(row, 1).value = 'RFQ #';
    ws.mergeCells(row, 2, row, 3);
    ws.getCell(row, 2).value = costing.rfqNo || '';
    styleRange(ws, row, 1, row, 3, { border: ALL_THIN, font: { name: 'Calibri', size: 10 }, alignment: { vertical: 'middle' } });
    ws.getCell(row, 1).font = { name: 'Calibri', size: 10, bold: true };

    ws.getCell(row, 6).value = 'DATE';
    ws.mergeCells(row, 7, row, 8);
    ws.getCell(row, 7).value = fmtLongDate(costing.date);
    styleRange(ws, row, 6, row, 8, { border: ALL_THIN, font: { name: 'Calibri', size: 10 }, alignment: { horizontal: 'center', vertical: 'middle' } });
    ws.getCell(row, 6).font = { name: 'Calibri', size: 10, bold: true };
    ws.getRow(row).height = 20;

    // Row 6: CUSTOMER NAME | LOCATION | Project Name
    row = 6;
    ws.getCell(row, 1).value = 'CUSTOMER NAME';
    ws.mergeCells(row, 2, row, 3);
    ws.getCell(row, 2).value = costing.client || '';
    ws.getCell(row, 4).value = 'LOCATION';
    ws.mergeCells(row, 5, row, 6);
    ws.getCell(row, 5).value = costing.location || '';
    ws.getCell(row, 7).value = 'Project Name';
    ws.getCell(row, 8).value = costing.projectName || '';
    styleRange(ws, row, 1, row, 8, { border: ALL_THIN, font: { name: 'Calibri', size: 10 }, alignment: { vertical: 'middle', wrapText: true } });
    ws.getCell(row, 1).font = { name: 'Calibri', size: 10, bold: true };
    ws.getCell(row, 2).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    ws.getCell(row, 2).font = { name: 'Calibri', size: 10, bold: true };
    ws.getCell(row, 4).font = { name: 'Calibri', size: 10, bold: true };
    ws.getCell(row, 4).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(row, 5).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    ws.getCell(row, 7).font = { name: 'Calibri', size: 10, bold: true };
    ws.getRow(row).height = 21;

    // Row 7: ITEM DESCRIPTION | PART NUMBER | MOQ
    row = 7;
    ws.getCell(row, 1).value = 'ITEM DESCRIPTION';
    ws.mergeCells(row, 2, row, 3);
    ws.getCell(row, 2).value = costing.title || '';
    ws.getCell(row, 4).value = 'PART NUMBER';
    ws.mergeCells(row, 5, row, 6);
    ws.getCell(row, 5).value = costing.partNumber || '';
    ws.getCell(row, 7).value = 'MOQ';
    ws.getCell(row, 8).value = r.batch;
    styleRange(ws, row, 1, row, 8, { border: ALL_THIN, font: { name: 'Calibri', size: 10 }, alignment: { vertical: 'middle', wrapText: true } });
    ws.getCell(row, 1).font = { name: 'Calibri', size: 10, bold: true };
    ws.getCell(row, 2).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    ws.getCell(row, 2).font = { name: 'Calibri', size: 10, bold: true };
    ws.getCell(row, 4).font = { name: 'Calibri', size: 10, bold: true };
    ws.getCell(row, 4).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(row, 5).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(row, 7).font = { name: 'Calibri', size: 10, bold: true };
    ws.getCell(row, 8).alignment = { horizontal: 'right', vertical: 'middle' };
    ws.getCell(row, 8).numFmt = '#,##0';
    ws.getRow(row).height = 21;

    // Row 9: Material Specs 3-column header
    row = 9;
    ws.mergeCells(row, 1, row, 2);
    ws.getCell(row, 1).value = 'MATERIAL FOR FOAM';
    ws.mergeCells(row, 3, row, 5);
    ws.getCell(row, 3).value = 'MATERIAL FOR CARTON';
    ws.mergeCells(row, 6, row, 8);
    ws.getCell(row, 6).value = 'MATERIAL FOR OTHERS';
    styleRange(ws, row, 1, row, 8, {
      border: ALL_THIN,
      fill: HDR_FILL,
      font: { name: 'Calibri', size: 10, bold: true },
      alignment: { horizontal: 'center', vertical: 'middle' },
    });
    ws.getRow(row).height = 20;
    row++;

    const mmPerInch = formulas?.constants?.mmPerInch ?? 25.4;
    const sqInPerSqFt = formulas?.constants?.sqInPerSqFt ?? 144;
    const incomeTaxFrac = (formulas?.constants?.incomeTaxPct ?? 30) / 100;

    const hasManualFoam = String(specs.foam?.matlPrice ?? '').trim() !== '';
    const hasManualCarton = String(specs.carton?.matlPrice ?? '').trim() !== '';
    const hasManualOthers = String(specs.others?.matlPrice ?? '').trim() !== '';
    const hasManualRoll = String(specs.carton?.rollWidthIn ?? '').trim() !== '';

    const specRows = [
      ['1. FOAM TYPE', specs.foam?.type || '', '1. FLUTE TYPE', specs.carton?.fluteType || '', null, '1. Material Type', specs.others?.type || '', false],
      ['2. DENSITY:', specs.foam?.density || '', '2. PAPER COMB.', specs.carton?.paperComb || '', null, '2. Total Volume', specs.others?.totalVolume || '', false],
      ['3. MATL SIZE:', specs.foam?.matlSize || '', '3. MATL SIZE:', toNum(specs.carton?.matlSizeW) || null, toNum(specs.carton?.matlSizeL) || null, '3. Material Size', specs.others?.matlSize || '', 'size'],
      ['4. BUYING PRICE:', toNum(specs.foam?.buyingPrice) || null, '4. BUYING PRICE:', toNum(specs.carton?.buyingPrice) || null, null, '4. Buying Price', toNum(specs.others?.buyingPrice) || null, 'money'],
      ['5. SUPPLIER:', specs.foam?.supplier || '', '5. SUPPLIER:', specs.carton?.supplier || '', null, '5. Supplier name', specs.others?.supplier || '', false],
      ['6. # OF OUTS', toNum(specs.foam?.outs) || 1, '6. # OF OUTS', toNum(specs.carton?.outs) || 1, null, '6. # OF OUTS', toNum(specs.others?.outs) || 1, 'outs'],
      ['7. PROD. DIM.:', specs.foam?.prodDim || '', '7. PROD. DIM.:', specs.carton?.prodDim || '', null, '7. PROD. DIM.:', specs.others?.prodDim || '', false],
      [
        '8. MATL PRICE:',
        hasManualFoam ? r.foamMatlPrice : fCell('IF(N(B13)>0,N(B13)*IF(N(B15)>0,N(B15),1),0)', r.foamMatlPrice),
        '8. MATL PRICE:',
        hasManualCarton ? r.cartonMatlPrice : fCell('IF(N(K8)>0,N(K8)/IF(N(D15)>0,N(D15),1),0)', r.cartonMatlPrice),
        null,
        '8. MATL PRICE:',
        hasManualOthers ? r.othersMatlPrice : fCell('IF(N(G13)>0,N(G13)/IF(N(G15)>0,N(G15),1),0)', r.othersMatlPrice),
        'total',
      ],
    ];

    specRows.forEach(([fL, fV, cL, cV1, cV2, oL, oV, kind]) => {
      const isTotal = kind === 'total';
      const isMoney = kind === 'money' || isTotal;
      ws.getCell(row, 1).value = fL;
      ws.getCell(row, 2).value = fV;
      ws.getCell(row, 3).value = cL;
      if (kind === 'size') {
        ws.getCell(row, 4).value = cV1;
        ws.getCell(row, 5).value = cV2;
      } else {
        ws.mergeCells(row, 4, row, 5);
        ws.getCell(row, 4).value = cV1;
      }
      ws.getCell(row, 6).value = oL;
      ws.mergeCells(row, 7, row, 8);
      ws.getCell(row, 7).value = oV;

      styleRange(ws, row, 1, row, 8, {
        border: ALL_THIN,
        font: { name: 'Calibri', size: 10, bold: isTotal },
        alignment: { vertical: 'middle', wrapText: true },
      });
      if (kind === 'size') {
        styleRange(ws, row, 4, row, 5, { fill: GRAY_FILL, alignment: { horizontal: 'right', vertical: 'middle' } });
      }
      if (kind === 'outs') {
        [2, 4, 7].forEach((c) => {
          ws.getCell(row, c).alignment = { horizontal: 'right', vertical: 'middle' };
        });
      }
      if (isMoney) {
        [2, 4, 7].forEach((c) => {
          const cell = ws.getCell(row, c);
          if (typeof cell.value === 'number' || (cell.value && typeof cell.value === 'object' && cell.value.formula)) {
            cell.numFmt = moneyFmt;
            cell.alignment = { horizontal: 'right', vertical: 'middle' };
          }
        });
      }
      ws.getRow(row).height = 19;
      row++;
    });

    // ---- Non-Printing Formula Panel Top Block (J3:K8 — matches Excel P4:Q8) ----
    const effRoll = r.cartonRollIn || 0;
    const sqInVal = effRoll > 0 && r.cartonLIn > 0 ? effRoll * r.cartonLIn : 0;
    const sheetPriceVal = r.cartonSqFt > 0 && toNum(specs.carton?.buyingPrice) > 0 ? r.cartonSqFt * toNum(specs.carton?.buyingPrice) : 0;

    ws.mergeCells('J3:K3');
    ws.getCell('J3').value = 'FORMULA PANEL (NON-PRINTING)';
    styleRange(ws, 3, 10, 3, 11, {
      border: ALL_THIN,
      fill: HDR_FILL,
      font: { name: 'Calibri', size: 8.5, bold: true },
      alignment: { horizontal: 'center', vertical: 'middle' },
    });

    ws.getCell('J4').value = fCell(`IF(N(D12)>0,N(D12)/${mmPerInch},0)`, r.cartonWIn);
    ws.getCell('K4').value = hasManualRoll
      ? toNum(specs.carton?.rollWidthIn)
      : fCell('IF(N(J4)>0,INT(N(J4))+2,0)', r.cartonRollIn);
    ws.getCell('J5').value = 'W (in) = D12/25.4';
    ws.getCell('K5').value = 'Roll W (auto = W+2)';
    ws.getCell('J6').value = fCell(`IF(N(E12)>0,N(E12)/${mmPerInch},0)`, r.cartonLIn);
    ws.getCell('K6').value = 'L (in) = E12/25.4';
    ws.getCell('J7').value = fCell('N(J6)*N(K4)', sqInVal);
    ws.getCell('K7').value = fCell(`N(J7)/${sqInPerSqFt}`, r.cartonSqFt);
    ws.getCell('J8').value = 'Sheet Price (K7×D13)';
    ws.getCell('K8').value = fCell('N(K7)*N(D13)', sheetPriceVal);

    styleRange(ws, 4, 10, 8, 11, {
      border: ALL_THIN,
      font: { name: 'Calibri', size: 9.5 },
      alignment: { horizontal: 'right', vertical: 'middle' },
    });
    ws.getCell('K4').fill = TAN_FILL;
    ws.getCell('K4').font = { name: 'Calibri', size: 10, bold: true };
    ['J5', 'K5', 'K6', 'J8'].forEach((addr) => {
      ws.getCell(addr).font = { name: 'Calibri', size: 8, italic: true, color: { argb: 'FF64748B' } };
      ws.getCell(addr).alignment = { horizontal: 'left', vertical: 'middle' };
    });
    ws.getCell('K8').fill = AMBER_FILL;
    ws.getCell('K8').font = { name: 'Calibri', size: 10, bold: true };
    ws.getCell('K8').numFmt = moneyFmt;

    // Additional Materials / Supplies (if any)
    const extraMaterials = (costing.materials ?? []).filter((x) => !isBlankRow(x));
    let extraMatTotRow = null;
    if (extraMaterials.length > 0) {
      row += 1;
      ws.mergeCells(row, 1, row, 4);
      ws.getCell(row, 1).value = 'ADDITIONAL MATERIALS / SUPPLIES';
      ws.getCell(row, 5).value = 'QTY';
      ws.getCell(row, 6).value = 'UNIT';
      ws.getCell(row, 7).value = 'UNIT COST';
      ws.getCell(row, 8).value = 'SUBTOTAL';
      styleRange(ws, row, 1, row, 8, {
        border: ALL_THIN,
        fill: HDR_FILL,
        font: { name: 'Calibri', size: 10, bold: true },
        alignment: { horizontal: 'center', vertical: 'middle' },
      });
      ws.getCell(row, 1).alignment = { horizontal: 'left', vertical: 'middle' };
      ws.getRow(row).height = 20;
      row++;

      const firstExtraRow = row;
      extraMaterials.forEach((m) => {
        ws.mergeCells(row, 1, row, 4);
        ws.getCell(row, 1).value = m.name;
        ws.getCell(row, 5).value = toNum(m.qty);
        ws.getCell(row, 6).value = m.unit;
        ws.getCell(row, 7).value = toNum(m.unitCost);
        ws.getCell(row, 8).value = fCell(`E${row}*G${row}`, lineTotal(m.qty, m.unitCost));
        styleRange(ws, row, 1, row, 8, { border: ALL_THIN, font: { name: 'Calibri', size: 10 }, alignment: { vertical: 'middle', wrapText: true } });
        ws.getCell(row, 5).alignment = { horizontal: 'right', vertical: 'middle' };
        ws.getCell(row, 5).numFmt = '#,##0.##';
        ws.getCell(row, 6).alignment = { horizontal: 'center', vertical: 'middle' };
        ws.getCell(row, 7).numFmt = moneyFmt;
        ws.getCell(row, 7).alignment = { horizontal: 'right', vertical: 'middle' };
        ws.getCell(row, 8).numFmt = moneyFmt;
        ws.getCell(row, 8).alignment = { horizontal: 'right', vertical: 'middle' };
        ws.getCell(row, 8).font = { name: 'Calibri', size: 10, bold: true };
        ws.getRow(row).height = 19;
        row++;
      });
      const lastExtraRow = row - 1;

      extraMatTotRow = row;
      ws.mergeCells(row, 1, row, 7);
      ws.getCell(row, 1).value = 'ADDITIONAL MATERIALS TOTAL';
      ws.getCell(row, 8).value = fCell(`SUM(H${firstExtraRow}:H${lastExtraRow})`, r.lineMaterials);
      styleRange(ws, row, 1, row, 8, { border: ALL_THIN, font: { name: 'Calibri', size: 10, bold: true }, alignment: { vertical: 'middle' } });
      ws.getCell(row, 1).alignment = { horizontal: 'right', vertical: 'middle' };
      ws.getCell(row, 8).numFmt = moneyFmt;
      ws.getCell(row, 8).alignment = { horizontal: 'right', vertical: 'middle' };
      ws.getRow(row).height = 20;
      row++;
    }

    // 3-Column Process / Consumables / Others
    row += 1;
    ws.getCell(row, 1).value = 'PROCESS';
    ws.getCell(row, 2).value = 'LABOR CHARGES';
    ws.getCell(row, 3).value = 'PRINTING AND JOINT CONSUMABLES';
    ws.getCell(row, 4).value = 'CHARGES';
    ws.getCell(row, 5).value = 'TOTAL AREA';
    ws.mergeCells(row, 6, row, 8);
    ws.getCell(row, 6).value = 'OTHERS';
    styleRange(ws, row, 1, row, 8, {
      border: ALL_THIN,
      fill: HDR_FILL,
      font: { name: 'Calibri', size: 9.5, bold: true },
      alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    });
    ws.getRow(row).height = 26;
    row++;

    const laborRows = (costing.labor ?? []).filter((x) => String(x.name ?? '').trim() || toNum(x.unitCost) > 0);
    const consRows = (costing.consumables ?? []).filter((x) => String(x.name ?? '').trim() || toNum(x.charge) > 0);
    const extraOh = (costing.overhead ?? []).filter((x) => !isBlankRow(x));

    const hasManualSafety = String(os.safetyFactorManual ?? '').trim() !== '';
    const hasManualOthersCost = String(os.othersCost ?? '').trim() !== '';

    const hasManualOverhead = String(os.overhead ?? '').trim() !== '';
    const overheadExcelVal = hasManualOverhead
      ? toNum(os.overhead)
      : toNum(os.overheadRate) > 0
        ? fCell(`IF(H7>0,${toNum(os.overheadRate)}/H7,0)`, r.overheadSpecResolved)
        : '';

    const othersEntries = [
      ['Blade / Mold:', toNum(os.bladeMold) || '', ''],
      ['Overhead:', overheadExcelVal, os.overheadFreq || (r.overheadSpecResolved > 0 ? 'Frequency' : '')],
      [
        `${r.safetyFactorPct}% safety factor :`,
        hasManualSafety ? r.safetyFactor : fCell(`D17*${r.safetyFactorPct / 100}`, r.safetyFactor),
        '',
      ],
      [
        'Others:',
        hasManualOthersCost ? r.othersCostResolved : fCell(`(B17+D17+G17)*${r.othersPct / 100}`, r.othersCostResolved),
        '',
      ],
      ...extraOh.map((x) => [x.name, toNum(x.cost) || '', '']),
    ];

    const bodyLen = Math.max(5, laborRows.length, consRows.length, othersEntries.length);
    const gridStartRow = row;

    for (let i = 0; i < bodyLen; i++) {
      const l = laborRows[i];
      const c = consRows[i];
      const o = othersEntries[i];

      ws.getCell(row, 1).value = l?.name ?? '';
      const lSub = l ? lineTotal(l.qty, l.unitCost) : 0;
      ws.getCell(row, 2).value = l && lSub > 0 ? lSub : '';

      ws.getCell(row, 3).value = c?.name ?? '';
      ws.getCell(row, 4).value = c && toNum(c.charge) > 0 ? toNum(c.charge) : '';
      ws.getCell(row, 5).value = c?.totalArea ?? '';

      ws.getCell(row, 6).value = o?.[0] ?? '';
      ws.getCell(row, 7).value = o?.[1] ?? '';
      ws.getCell(row, 8).value = o?.[2] ?? '';

      styleRange(ws, row, 1, row, 8, {
        border: ALL_THIN,
        font: { name: 'Calibri', size: 10 },
        alignment: { vertical: 'middle', wrapText: true },
      });
      [2, 4, 7].forEach((col) => {
        const cell = ws.getCell(row, col);
        if (typeof cell.value === 'number' || (cell.value && typeof cell.value === 'object' && cell.value.formula)) {
          cell.numFmt = moneyFmt;
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        }
      });
      ws.getCell(row, 5).alignment = { horizontal: 'right', vertical: 'middle' };
      ws.getCell(row, 8).alignment = { horizontal: 'right', vertical: 'middle' };
      ws.getCell(row, 8).font = { name: 'Calibri', size: 9, color: { argb: 'FF475569' } };
      ws.getRow(row).height = 19;
      row++;
    }
    const gridEndRow = row - 1;

    // Totals row for Process / Consumables / Others (LIVE SUM FORMULAS)
    const gridTotRow = row;
    ws.getCell(row, 1).value = 'TOTAL COST';
    ws.getCell(row, 2).value = fCell(`SUM(B${gridStartRow}:B${gridEndRow})`, r.labor);
    ws.getCell(row, 3).value = 'TOTAL COST';
    ws.getCell(row, 4).value = fCell(`SUM(D${gridStartRow}:D${gridEndRow})`, r.consumables);
    ws.getCell(row, 5).value = '';
    ws.getCell(row, 6).value = 'TOTAL COST';
    ws.mergeCells(row, 7, row, 8);
    ws.getCell(row, 7).value = fCell(`SUM(G${gridStartRow}:G${gridEndRow})`, r.overhead);
    styleRange(ws, row, 1, row, 8, {
      border: ALL_THIN,
      font: { name: 'Calibri', size: 10, bold: true },
      alignment: { vertical: 'middle' },
    });
    [2, 4, 7].forEach((col) => {
      ws.getCell(row, col).numFmt = moneyFmt;
      ws.getCell(row, col).alignment = { horizontal: 'right', vertical: 'middle' };
    });
    ws.getRow(row).height = 20;

    // Bottom Summary Box (2 rows, medium outer border) — LIVE FORMULAS
    row += 2;
    const sumRow1 = row;
    const tpRowStart = gridStartRow; // Aligns J:K Target Price check with the Process/Others grid!

    const bcFormula = extraMatTotRow
      ? `B17+D17+G17+H${extraMatTotRow}+B${gridTotRow}+D${gridTotRow}+G${gridTotRow}`
      : `B17+D17+G17+B${gridTotRow}+D${gridTotRow}+G${gridTotRow}`;

    ws.getCell(row, 1).value = 'TOTAL BASED COST';
    ws.getCell(row, 2).value = fCell(bcFormula, r.totalCost);
    ws.getCell(row, 3).value = 'TARGET PRICE';
    ws.getCell(row, 4).value = r.targetPrice > 0 ? r.targetPrice : null;
    ws.getCell(row, 5).value = 'MARGIN IF HIT TP';
    ws.getCell(row, 6).value = fCell(
      `IF(N(D${sumRow1})>0,K${tpRowStart + 4},"-")`,
      r.remainingMarginIfHitTP !== null ? r.remainingMarginIfHitTP / 100 : '-',
    );
    ws.getCell(row, 7).value = 'COSTING CATEGORY';
    ws.getCell(row, 8).value = (costing.costingCategory || '').toUpperCase();
    styleRange(ws, row, 1, row, 8, {
      border: ALL_THIN,
      font: { name: 'Calibri', size: 9.5, bold: true },
      alignment: { vertical: 'middle', wrapText: true },
    });
    ws.getCell(row, 2).numFmt = moneyFmt;
    ws.getCell(row, 2).alignment = { horizontal: 'right', vertical: 'middle' };
    ws.getCell(row, 4).numFmt = moneyFmt;
    ws.getCell(row, 4).alignment = { horizontal: 'right', vertical: 'middle' };
    ws.getCell(row, 6).numFmt = pctFmt;
    ws.getCell(row, 6).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getCell(row, 8).alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(row).height = 24;

    // ---- Non-Printing Formula Panel Bottom Block (J..K: Target Price & 30% Income Tax Check) ----
    const tpRows = [
      ['TARGET PRICE', fCell(`N(D${sumRow1})`, r.targetPrice || 0), moneyFmt, false],
      ['PROFIT', fCell(`IF(N(K${tpRowStart})>0,N(K${tpRowStart})-N(B${sumRow1}),0)`, r.tpProfit || 0), moneyFmt, false],
      [`INCOME TAX (${Math.round(incomeTaxFrac * 100)}%)`, fCell(`N(K${tpRowStart + 1})*${incomeTaxFrac}`, r.tpIncomeTax || 0), moneyFmt, false],
      ['NEW BC', fCell(`IF(N(K${tpRowStart})>0,N(B${sumRow1})+N(K${tpRowStart + 2}),0)`, r.tpNewBC || 0), moneyFmt, false],
      ['REMAINING MARGIN', fCell(`IF(N(K${tpRowStart})>0,(N(K${tpRowStart})-N(K${tpRowStart + 3}))/N(K${tpRowStart}),0)`, r.remainingMarginIfHitTP !== null ? r.remainingMarginIfHitTP / 100 : 0), pctFmt, true],
    ];
    tpRows.forEach(([label, val, fmt, highlight], idx) => {
      const rr = tpRowStart + idx;
      ws.getCell(rr, 10).value = label;
      ws.getCell(rr, 11).value = val;
      styleRange(ws, rr, 10, rr, 11, {
        border: ALL_THIN,
        fill: highlight ? AMBER_FILL : DARK_GRAY_FILL,
        font: { name: 'Calibri', size: 9.5, bold: true },
        alignment: { vertical: 'middle' },
      });
      ws.getCell(rr, 11).alignment = { horizontal: 'right', vertical: 'middle' };
      ws.getCell(rr, 11).numFmt = fmt;
    });

    row++;
    const sumRow2 = row;
    const remarksText = [
      r.toolingCostResolved > 0 ? `TOOLING COST: ${r.toolingCostResolved}` : '',
      costing.notes || '',
    ].filter(Boolean).join(' · ');
    const quotedVal = String(costing.quotedPrice ?? '').trim() !== '' ? toNum(costing.quotedPrice) : r.netPrice;

    ws.getCell(row, 1).value = 'MARGIN';
    ws.getCell(row, 2).value = r.effectiveMargin / 100;
    ws.getCell(row, 3).value = 'REMARKS';
    ws.mergeCells(row, 4, row, 6);
    ws.getCell(row, 4).value = remarksText;
    ws.getCell(row, 7).value = `QUOTED PRICE\n${symbol} ${quotedVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    ws.getCell(row, 8).value = `QUOTATION NO:\n${costing.quotationNo || ''}`;

    styleRange(ws, row, 1, row, 8, {
      border: ALL_THIN,
      font: { name: 'Calibri', size: 9.5, bold: true },
      alignment: { vertical: 'middle', wrapText: true },
    });
    ws.getCell(row, 2).numFmt = pctFmt;
    ws.getCell(row, 2).alignment = { horizontal: 'center', vertical: 'middle' };
    styleRange(ws, row, 4, row, 6, {
      fill: GREEN_FILL,
      font: { name: 'Calibri', size: 10, bold: true, italic: true },
      alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    });
    ws.getRow(row).height = 30;

    // Medium outer border on Summary Box
    for (let c = 1; c <= 8; c++) {
      ws.getCell(sumRow1, c).border = { ...ws.getCell(sumRow1, c).border, top: MED };
      ws.getCell(sumRow2, c).border = { ...ws.getCell(sumRow2, c).border, bottom: MED };
    }
    ws.getCell(sumRow1, 1).border = { ...ws.getCell(sumRow1, 1).border, left: MED };
    ws.getCell(sumRow2, 1).border = { ...ws.getCell(sumRow2, 1).border, left: MED };
    ws.getCell(sumRow1, 8).border = { ...ws.getCell(sumRow1, 8).border, right: MED };
    ws.getCell(sumRow2, 8).border = { ...ws.getCell(sumRow2, 8).border, right: MED };

    // Signatories
    if (opts.showSignatories !== false) {
      row += 3;
      ws.mergeCells(row, 1, row, 2);
      ws.getCell(row, 1).value = `Prepared by: ${costing.preparedBy || ''}`;
      ws.mergeCells(row, 4, row, 5);
      ws.getCell(row, 4).value = `Reviewed By: ${costing.reviewedBy || ''}`;
      ws.mergeCells(row, 7, row, 8);
      ws.getCell(row, 7).value = `Approved by: ${costing.approvedBy || ''}`;
      [1, 2, 4, 5, 7, 8].forEach((c) => {
        ws.getCell(row, c).border = { top: THIN };
        ws.getCell(row, c).font = { name: 'Calibri', size: 10, bold: true };
      });
      ws.getRow(row).height = 20;
    }

    // Document Control Footer
    if (opts.showDocControl !== false) {
      row += 2;
      const docLines = [
        [costing.formCode ?? settings?.formCode ?? 'EFO01-01A', true],
        [`Date Revised: ${fmtLongDate(costing.dateRevised ?? settings?.dateRevised ?? '2013-09-10')}`, false],
        [`Date Effective: ${fmtLongDate(costing.dateEffective ?? settings?.dateEffective ?? '2013-09-10')}`, false],
        [`Retention Period: ${costing.retentionPeriod ?? settings?.retentionPeriod ?? '3 years'}`, false],
      ];
      docLines.forEach(([txt, bold]) => {
        ws.mergeCells(row, 1, row, 3);
        ws.getCell(row, 1).value = txt;
        ws.getCell(row, 1).font = { name: 'Calibri', size: 8.5, bold };
        ws.getRow(row).height = 14;
        row++;
      });
    }

    // Suggested Margin callout boxes
    if (opts.showSuggestedMargin !== false && (costing.suggestedMarginNote || costing.suggestedMarginValue)) {
      row += 1;
      ws.mergeCells(row, 1, row, 8);
      ws.getCell(row, 1).value = 'Suggested Margin';
      ws.getCell(row, 1).font = { name: 'Calibri', size: 10, bold: true };
      ws.getCell(row, 1).alignment = { horizontal: 'center', vertical: 'middle' };
      row++;

      ws.mergeCells(row, 1, row, 4);
      ws.getCell(row, 1).value = costing.suggestedMarginNote || '';
      ws.mergeCells(row, 5, row, 8);
      ws.getCell(row, 5).value = costing.suggestedMarginValue || '';
      styleRange(ws, row, 1, row, 4, {
        border: { top: AMBER_BORDER, left: AMBER_BORDER, bottom: AMBER_BORDER, right: AMBER_BORDER },
        font: { name: 'Calibri', size: 10 },
        alignment: { vertical: 'middle', wrapText: true },
      });
      styleRange(ws, row, 5, row, 8, {
        border: { top: AMBER_BORDER, left: AMBER_BORDER, bottom: AMBER_BORDER, right: AMBER_BORDER },
        font: { name: 'Calibri', size: 10 },
        alignment: { vertical: 'middle' },
      });
      ws.getRow(row).height = 24;
    }

    // Print area covers only the clean A:H form so the J:K Formula Panel stays non-printing
    ws.pageSetup.printArea = `A1:H${Math.max(row, 30)}`;
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safe = (costing.title || 'costing').replace(/[^\w\-]+/g, '_').slice(0, 60);
  a.href = url;
  a.download = `${safe}_${costing.date || 'costing'}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
