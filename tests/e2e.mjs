// End-to-end smoke test (run with the dev server up):  node tests/e2e.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';

setTimeout(() => { console.log('TIMEOUT'); process.exit(2); }, 90000);
const URL = process.env.APP_URL ?? 'http://127.0.0.1:5173/';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
page.on('dialog', (d) => d.accept());

const step = async (name, fn) => {
  try { await fn(); console.log('PASS', name); }
  catch (e) { console.log('FAIL', name, '\n   ', e.message.slice(0, 400)); process.exitCode = 1; }
};
const txt = (loc) => loc.innerText().then((s) => s.replace(/\s+/g, ' ').trim());
const summary = page.locator('aside[aria-label="Cost and profit summary"]');

await page.goto(URL);
await page.evaluate(() => localStorage.clear());
await page.goto(URL);

await step('seeded: 3 sample records + library', async () => {
  await page.getByTestId('nav-saved').click();
  assert.equal(await page.getByTestId('saved-card').count(), 3);
  const t = await txt(page.locator('main, #root'));
  assert.match(t, /LA 30\/60 INSERT E/);
  assert.match(t, /RSC Shipping Carton/);
  assert.match(t, /Folding Carton/);
});

await step('LA 30/60 INSERT E breakdown print form', async () => {
  await page.getByTestId('saved-card').filter({ hasText: 'LA 30/60 INSERT E' }).getByRole('button', { name: /View/ }).click();
  const sheet = page.getByTestId('print-sheet');
  const t = await txt(sheet);
  assert.match(t, /COSTING BREAKDOWN FORM/);
  assert.match(t, /SHINSEI/);
  assert.match(t, /LISP DIEZMO CABUYAO/);
  assert.match(t, /KDO355-5/);
  assert.match(t, /150\/125\/150/);
  assert.match(t, /0\.73/);
  assert.match(t, /0\.58/);
  assert.match(t, /15\.13/);
  assert.match(t, /16\.44/);
  assert.match(t, /TOOLING COST: 3223\.62/);
  assert.match(t, /EFO01-01A/);
  await page.screenshot({ path: 'tests/shot-breakdown-form.png', fullPage: true });
  await page.getByRole('button', { name: 'Back' }).click();
});

await step('open sample: totals foot', async () => {
  await page.getByTestId('saved-card').filter({ hasText: 'RSC Shipping' }).getByRole('button', { name: /Edit/ }).click();
  const t = await txt(summary);
  console.log('   summary:', t.slice(0, 260));
  // Sample 1 by hand: materials 71,225+34,800+3,360+7,560+1,140+3,500+7,000=128,585 ; labor 4,560+2,880+1,600+1,600+880=11,520 ; overhead 42,200
  assert.match(t, /Materials ₱128,585\.00/);
  assert.match(t, /Labor ₱11,520\.00/);
  assert.match(t, /Overhead ₱42,200\.00/);
  assert.match(t, /Total Production Cost ₱182,305\.00/);
  assert.match(t, /Cost per Unit.*₱36\.46/);
  assert.match(t, /₱227,881\.25/); // ×1.25
  await page.screenshot({ path: 'tests/shot-desktop-editor.png', fullPage: true });
});

await step('new costing, autocomplete, keyboard flow', async () => {
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.getByLabel('Item description / Costing title').fill('QA Test Box');
  await page.getByLabel(/^Customer name/).fill('QA Client');
  await page.getByLabel('MOQ / Batch qty').fill('10');

  const mats = page.locator('section[aria-label="Materials / Supplies"]');
  const item1 = mats.getByLabel('Item', { exact: true }).first();
  await item1.click();
  await item1.fill('kraft');
  await page.getByRole('option', { name: /Kraft Liner Board 150gsm/ }).waitFor();
  await page.keyboard.press('Enter');
  assert.equal(await mats.getByLabel('Unit', { exact: true }).first().inputValue(), 'kg');
  assert.equal(await mats.getByLabel('Unit cost', { exact: true }).first().inputValue(), '38.5');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Qty');
  await page.keyboard.type('3');
  await page.keyboard.press('Tab'); // unit
  await page.keyboard.press('Tab'); // unit cost
  await page.keyboard.press('Enter'); // last row → new row
  assert.equal(await mats.getByLabel('Item', { exact: true }).count(), 2);
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Item');
  await page.keyboard.type('Custom item');
  await page.keyboard.press('Tab'); await page.keyboard.type('2');
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.type('100');
  assert.equal(await txt(mats), (await txt(mats))); // no throw
  assert.match(await txt(mats), /₱115\.50/);
  assert.match(await txt(mats), /₱200\.00/);

  const labor = page.locator('section[aria-label="Labor / Manpower"]');
  await labor.getByLabel('Role / Task').first().fill('Press');
  await page.keyboard.press('Enter');
  await page.keyboard.type('8');
  assert.match(await txt(labor), /₱960\.00/);

  const oh = page.locator('section[aria-label="Overhead & Miscellaneous"]');
  await oh.getByLabel('Expense').first().fill('Delivery');
  await oh.getByLabel('Cost', { exact: true }).first().fill('500');
});

await step('live summary math + markup/margin/discount', async () => {
  let t = await txt(summary);
  assert.match(t, /Materials ₱315\.50/);
  assert.match(t, /Labor ₱960\.00/);
  assert.match(t, /Overhead ₱500\.00/);
  assert.match(t, /Total Production Cost ₱1,775\.50/);
  assert.match(t, /Cost per Unit.*₱177\.55/);
  assert.match(t, /List price ₱2,219\.38 ₱221\.94/);
  assert.match(t, /VAT 12\.00% ₱266\.33/);
  assert.match(t, /Estimated Net Profit.*₱443\.88/);
  await summary.getByRole('button', { name: 'Margin %' }).click();
  await summary.getByLabel(/Target profit margin/).fill('20');
  t = await txt(summary);
  assert.match(t, /List price ₱2,219\.38/);
  await summary.getByLabel('Discount', { exact: true }).fill('10');
  t = await txt(summary);
  assert.match(t, /Discount -₱221\.94/);
  assert.match(t, /₱1,997\.44/); // net price 2219.38-221.94
  await summary.getByLabel('Discount', { exact: true }).fill('0');
});

await step('save → saved list, search, duplicate, delete', async () => {
  await page.getByTestId('save-btn').click();
  await page.getByTestId('nav-saved').click();
  assert.equal(await page.getByTestId('saved-card').count(), 4);
  await page.getByLabel('Search saved costings').fill('QA');
  assert.equal(await page.getByTestId('saved-card').count(), 1);
  await page.getByRole('button', { name: /Duplicate/ }).click();
  assert.equal(await page.getByLabel('Item description / Costing title').inputValue(), 'QA Test Box (Copy)');
  await page.getByTestId('nav-saved').click();
  assert.equal(await page.getByTestId('saved-card').count(), 5);
  await page.getByRole('button', { name: /Delete QA Test Box \(Copy\)/ }).click();
  assert.equal(await page.getByTestId('saved-card').count(), 4);
  // persistence
  await page.reload();
  await page.getByTestId('nav-saved').click();
  assert.equal(await page.getByTestId('saved-card').count(), 4);
});

await step('print preview, quote mode, CSV download', async () => {
  await page.getByLabel('Search saved costings').fill('QA');
  await page.getByRole('button', { name: /View/ }).click();
  const sheet = page.getByTestId('print-sheet');
  let t = await txt(sheet);
  assert.match(t, /COSTING BREAKDOWN FORM/i);
  assert.match(t, /TOTAL BASED COST/i);
  await page.screenshot({ path: 'tests/shot-preview.png', fullPage: true });
  await page.getByLabel('Client quote mode').check();
  t = await txt(sheet);
  assert.match(t, /Quotation/i);
  assert.doesNotMatch(t, /profit|production cost|Markup|margin/i);
  assert.match(t, /Total amount due ₱2,485\.71/);
});

await step('CSV download contents', async () => {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV' }).click()]);
  const p = await dl.path();
  const csv = fs.readFileSync(p, 'utf8');
  console.log('   file:', dl.suggestedFilename());
  assert.match(csv, /Quotation/i);
});

await step('item library → autocomplete', async () => {
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('nav-editor').click();
  await page.getByTestId('nav-library').click();
  const dlg = page.getByRole('dialog', { name: 'Item Library' });
  await dlg.getByLabel('Item', { exact: true }).fill('Test Tape');
  await dlg.getByLabel('Unit', { exact: true }).first().fill('roll');
  await dlg.getByLabel(/Price/).fill('55');
  await dlg.getByRole('button', { name: 'Add to library' }).click();
  await dlg.getByLabel('Close library').click();
  const item = page.locator('section[aria-label="Materials / Supplies"]').getByLabel('Item', { exact: true }).last();
  await item.fill('test t');
  await page.getByRole('option', { name: /Test Tape/ }).waitFor();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('section[aria-label="Materials / Supplies"]').getByLabel('Unit cost', { exact: true }).last().inputValue(), '55');
});

await step('mobile layout', async () => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForTimeout(300);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) console.log('   wide:', await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1).slice(0, 8).map((e) => e.tagName + '.' + String(e.className).slice(0, 60) + ' ' + Math.round(e.getBoundingClientRect().right))));
  assert.ok(overflow <= 1, `horizontal overflow ${overflow}px`);
  await page.getByRole('button', { name: 'Toggle summary' }).waitFor();
  await page.locator('section[aria-label="Materials / Supplies"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'tests/shot-mobile-editor.png' });
  await page.getByRole('button', { name: 'Toggle summary' }).click();
  assert.match(await txt(page.locator('body')), /Estimated Net Profit/);
  await page.screenshot({ path: 'tests/shot-mobile-summary.png' });
});

console.log('console errors:', errors.length ? errors : 'none');
await browser.close();
process.exit(process.exitCode ?? 0);
