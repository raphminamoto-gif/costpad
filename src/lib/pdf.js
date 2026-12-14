import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { saveOrShareFile } from './saveFile.js';

const safeFile = (s) =>
  String(s || 'costing')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'costing';

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

/**
 * Captures the currently visible printable sheets (`.print-sheet`) and downloads
 * them as a multi-page A4 PDF without opening the browser print dialog.
 */
export async function downloadPdf(containerEl, costing, suffix = '') {
  if (!containerEl) return;
  const sheets = Array.from(containerEl.querySelectorAll('.print-sheet'));
  if (sheets.length === 0) return;

  const root = document.documentElement;
  root.classList.add('pdf-exporting');

  try {
    await nextFrame();

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 8;
    const maxW = pageW - margin * 2;
    const maxH = pageH - margin * 2;

    for (let i = 0; i < sheets.length; i++) {
      const el = sheets[i];
      if (i > 0) pdf.addPage();

      const dataUrl = await toPng(el, {
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
        filter: (node) => !(node instanceof HTMLElement && node.classList.contains('no-print')),
      });

      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = dataUrl;
      });

      const ratio = img.width / img.height;
      let w = maxW;
      let h = w / ratio;
      if (h > maxH) {
        h = maxH;
        w = h * ratio;
      }
      const x = margin + (maxW - w) / 2;
      pdf.addImage(dataUrl, 'PNG', x, margin, w, h, undefined, 'FAST');
    }

    const base = safeFile(costing?.title || costing?.client || 'costing');
    const date = costing?.date ? `_${safeFile(costing.date)}` : '';
    const tag = suffix ? `_${safeFile(suffix)}` : '';
    const filename = `${base}${tag}${date}.pdf`;
    const pdfBytes = new Uint8Array(pdf.output('arraybuffer'));
    await saveOrShareFile(pdfBytes, filename, 'application/pdf');
  } finally {
    root.classList.remove('pdf-exporting');
  }
}
