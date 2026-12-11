/**
 * Tiny, safe formula engine (no eval / no Function). Supports:
 *   numbers, variables, + - * / ^ ( ), unary minus, and the functions
 *   min, max, round, ceil, floor, abs, sqrt, ceilTo(x, step)
 * A leading "=" is ignored so Excel-style entries like "=105/300" work.
 */

const FUNCS = {
  min: (...a) => Math.min(...a),
  max: (...a) => Math.max(...a),
  round: (x, d = 0) => {
    const f = 10 ** d;
    return Math.round(x * f + Math.sign(x) * 1e-9) / f;
  },
  ceil: Math.ceil,
  floor: Math.floor,
  abs: Math.abs,
  sqrt: Math.sqrt,
  ceilTo: (x, step) => (step > 0 ? Math.ceil(x / step - 1e-9) * step : x),
};

function tokenize(src) {
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      const text = src.slice(i, j);
      if (!/^\d*\.?\d+$|^\d+\.$/.test(text)) throw new Error(`Bad number "${text}"`);
      tokens.push({ t: 'num', v: parseFloat(text) });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
      tokens.push({ t: 'id', v: src.slice(i, j) });
      i = j;
      continue;
    }
    if ('+-*/^(),×÷'.includes(ch)) {
      tokens.push({ t: 'op', v: ch === '×' ? '*' : ch === '÷' ? '/' : ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected "${ch}"`);
  }
  return tokens;
}

function parse(src) {
  const tokens = tokenize(src);
  let p = 0;
  const peek = () => tokens[p];
  const eat = (v) => {
    const t = tokens[p];
    if (!t || t.t !== 'op' || (v && t.v !== v)) throw new Error(v ? `Expected "${v}"` : 'Unexpected end');
    p++;
    return t;
  };
  const isOp = (v) => peek() && peek().t === 'op' && peek().v === v;

  function expr() {
    let node = term();
    while (isOp('+') || isOp('-')) {
      const op = eat().v;
      node = { k: 'bin', op, a: node, b: term() };
    }
    return node;
  }
  function term() {
    let node = unary();
    while (isOp('*') || isOp('/')) {
      const op = eat().v;
      node = { k: 'bin', op, a: node, b: unary() };
    }
    return node;
  }
  function unary() {
    if (isOp('-')) { eat(); return { k: 'neg', a: unary() }; }
    if (isOp('+')) { eat(); return unary(); }
    return power();
  }
  function power() {
    const base = primary();
    if (isOp('^')) { eat(); return { k: 'bin', op: '^', a: base, b: unary() }; }
    return base;
  }
  function primary() {
    const t = peek();
    if (!t) throw new Error('Unexpected end of formula');
    if (t.t === 'num') { p++; return { k: 'num', v: t.v }; }
    if (t.t === 'id') {
      p++;
      if (isOp('(')) {
        eat('(');
        const args = [];
        if (!isOp(')')) {
          args.push(expr());
          while (isOp(',')) { eat(','); args.push(expr()); }
        }
        eat(')');
        if (!FUNCS[t.v]) throw new Error(`Unknown function "${t.v}"`);
        return { k: 'call', name: t.v, args };
      }
      return { k: 'var', name: t.v };
    }
    if (isOp('(')) { eat('('); const n = expr(); eat(')'); return n; }
    throw new Error(`Unexpected "${t.v}"`);
  }

  const ast = expr();
  if (p < tokens.length) throw new Error(`Unexpected "${tokens[p].v}"`);
  return ast;
}

const cache = new Map();
function compile(src) {
  let c = cache.get(src);
  if (!c) {
    try {
      c = { ast: parse(src.replace(/^\s*=/, '')) };
    } catch (e) {
      c = { error: e.message };
    }
    if (cache.size > 500) cache.clear();
    cache.set(src, c);
  }
  return c;
}

function run(node, vars) {
  switch (node.k) {
    case 'num': return node.v;
    case 'var': {
      if (!(node.name in vars)) throw new Error(`Unknown variable "${node.name}"`);
      return vars[node.name];
    }
    case 'neg': return -run(node.a, vars);
    case 'call': return FUNCS[node.name](...node.args.map((a) => run(a, vars)));
    case 'bin': {
      const a = run(node.a, vars);
      const b = run(node.b, vars);
      if (node.op === '+') return a + b;
      if (node.op === '-') return a - b;
      if (node.op === '*') return a * b;
      if (node.op === '/') return a / b;
      return a ** b;
    }
    default: throw new Error('Bad expression');
  }
}

/** Evaluate → { ok, value, error }. Never throws. Non-finite results are errors. */
export function evaluate(expression, vars = {}) {
  const src = String(expression ?? '').trim();
  if (!src) return { ok: false, value: 0, error: 'Empty formula' };
  const c = compile(src);
  if (c.error) return { ok: false, value: 0, error: c.error };
  try {
    const value = run(c.ast, vars);
    if (!Number.isFinite(value)) return { ok: false, value: 0, error: 'Result is not a number (divide by zero?)' };
    return { ok: true, value, error: null };
  } catch (e) {
    return { ok: false, value: 0, error: e.message };
  }
}

/** For cells: "=105/300" → 0.35 ; plain numbers pass through ; otherwise null. */
export function evalCellInput(text) {
  const s = String(text ?? '').trim();
  if (!s.startsWith('=')) return null;
  const r = evaluate(s, {});
  return r.ok ? r.value : null;
}
