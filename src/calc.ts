/** Evaluates + − × ÷ with the usual order. A trailing operator is ignored. Returns null if there is no answer. */
export function calculate(expr: string): number | null {
  const parts = expr.replace(/[+−×÷.]+$/, '').match(/\d+(\.\d+)?|[+−×÷]/g);
  if (!parts || parts.length % 2 === 0) return null;
  const terms = [Number(parts[0])];
  for (let i = 1; i < parts.length; i += 2) {
    const op = parts[i], n = Number(parts[i + 1]);
    if (Number.isNaN(n)) return null;
    if (op === '×') terms[terms.length - 1] *= n;
    else if (op === '÷') terms[terms.length - 1] /= n;
    else terms.push(op === '−' ? -n : n);
  }
  const total = terms.reduce((a, b) => a + b, 0);
  return Number.isFinite(total) ? Math.round(total * 100) / 100 : null;
}

export function press(expr: string, key: string): string {
  if (key === 'C') return '';
  if (key === '=') { const r = calculate(expr); return r === null || r < 0 ? expr : String(r); }
  if (key === '⌫') return expr.slice(0, -1);
  if ('+−×÷'.includes(key)) return expr ? expr.replace(/[+−×÷.]$/, '') + key : expr;
  const last = expr.split(/[+−×÷]/).pop()!;
  if (key === '.') return last.includes('.') ? expr : expr + (last ? '.' : '0.');
  return expr.length < 40 ? (last === '0' ? expr.slice(0, -1) : expr) + key : expr;
}
