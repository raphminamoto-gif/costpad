# CostPad — fast product/project costing

React + Vite + Tailwind CSS v4 + Lucide icons. No backend: data lives in `localStorage`.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests for all the math + CSV
npm run test:e2e   # browser smoke test (needs Chrome; start `vite preview` and set APP_URL)
```

## How it works

- **Costing sheet** – header details, three line-item tables (Materials, Labor, Overhead), live summary.
  `Tab` moves between fields; `Enter` jumps to the same column on the next row, or adds a new row on the last one.
  Typing in a Material/Labor name shows Item Library suggestions (`↑/↓`, `Enter`); picking one fills unit and unit cost.
  The bookmark icon on a row saves it to the library.
- **Saved costings** – search, edit, view, duplicate (= template), delete. Two packaging samples are seeded on first run.
- **Print / PDF** – `Print / Save as PDF` uses the browser print dialog. *Client quote mode* hides production cost, markup/margin and profit.
- **CSV** – itemized breakdown + summary, Excel-friendly (UTF-8 BOM, plain numbers).

## Formulas (`src/lib/calc.js`)

```
line subtotal  = qty × unit cost                    (rounded to cents)
total cost     = materials + labor + overhead
cost per unit  = total cost ÷ batch size            (batch ≤ 0 → 1)
list price     = markup mode : cost × (1 + m%)
                 margin mode : cost ÷ (1 − m%)      (m capped at 99.99)
discount       = % of list price, or flat (capped at list price)
selling price  = list price − discount              (excl. VAT)
VAT            = selling price × VAT%
total due      = selling price + VAT
net profit     = selling price − total cost         (VAT is pass-through)
```

Markup is on cost, margin is on selling price: 25% markup ≡ 20% margin; 30% margin ≡ 42.86% markup.

## Connecting a database later

The UI only imports `repository` from `src/data/repository.js` (async methods:
`costings.list/get/save/remove`, `library.list/save/remove`, `settings.get/save`).
Re-implement those against your API and change the single `export const repository`.
