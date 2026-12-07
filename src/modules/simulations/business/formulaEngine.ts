import { SpreadsheetCell } from './types';

/**
 * Evaluated cell result returned by the safe spreadsheet formula parser.
 */
export interface EvaluatedCellResult {
  readonly raw: string;
  readonly value: number | string;
  readonly error?: '#REF!' | '#DIV/0!' | '#NAME?' | '#ERROR!';
  readonly isFormula: boolean;
}

const SUPPORTED_FUNCTIONS = new Set(['SUM', 'AVERAGE', 'MIN', 'MAX']);

type Token =
  | { readonly type: 'number'; readonly value: number }
  | { readonly type: 'percent'; readonly value: number }
  | { readonly type: 'ident'; readonly value: string }
  | { readonly type: 'op'; readonly value: '+' | '-' | '*' | '/' }
  | { readonly type: 'paren'; readonly value: '(' | ')' }
  | { readonly type: 'comma' }
  | { readonly type: 'colon' };

/**
 * Converts a spreadsheet coordinate such as "B3" into zero-based row/col indexes.
 */
export function parseCellRef(
  ref: string,
): { readonly col: number; readonly row: number } | null {
  const match = /^([A-Za-z]+)(\d+)$/.exec(ref.trim());
  if (!match) return null;
  const colLetters = match[1]!.toUpperCase();
  const rowNum = Number.parseInt(match[2]!, 10);
  if (rowNum < 1) return null;

  let col = 0;
  for (let i = 0; i < colLetters.length; i++) {
    col = col * 26 + (colLetters.charCodeAt(i) - 64);
  }
  return { col: col - 1, row: rowNum - 1 };
}

/**
 * Formats zero-based column and row indexes into an A1-style coordinate string.
 */
export function formatCellRef(col: number, row: number): string {
  let c = col + 1;
  let letters = '';
  while (c > 0) {
    const rem = (c - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    c = Math.floor((c - 1) / 26);
  }
  return `${letters}${row + 1}`;
}

/**
 * Expands a rectangular range (e.g., "B2:B5") into ordered uppercase cell references.
 */
export function expandCellRange(startRef: string, endRef: string): string[] | null {
  const start = parseCellRef(startRef);
  const end = parseCellRef(endRef);
  if (!start || !end) return null;

  const minRow = Math.min(start.row, end.row);
  const maxRow = Math.max(start.row, end.row);
  const minCol = Math.min(start.col, end.col);
  const maxCol = Math.max(start.col, end.col);

  // Prevent absurdly large range expansion attacks
  if ((maxRow - minRow + 1) * (maxCol - minCol + 1) > 500) {
    return null;
  }

  const refs: string[] = [];
  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      refs.push(formatCellRef(c, r));
    }
  }
  return refs;
}

function tokenizeFormula(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i]!)) {
        if (expr[i] === '.') dotCount++;
        numStr += expr[i];
        i++;
      }
      if (dotCount > 1 || numStr === '.') {
        throw new Error('#ERROR!');
      }
      const parsed = Number.parseFloat(numStr);
      if (Number.isNaN(parsed)) {
        throw new Error('#ERROR!');
      }
      if (expr[i] === '%') {
        i++;
        tokens.push({ type: 'percent', value: parsed / 100 });
      } else {
        tokens.push({ type: 'number', value: parsed });
      }
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      let ident = '';
      while (i < expr.length && /[A-Za-z0-9_]/.test(expr[i]!)) {
        ident += expr[i];
        i++;
      }
      tokens.push({ type: 'ident', value: ident.toUpperCase() });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }

    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }

    if (ch === ':') {
      tokens.push({ type: 'colon' });
      i++;
      continue;
    }

    throw new Error('#ERROR!');
  }

  return tokens;
}

/**
 * Evaluates a single spreadsheet formula safely via recursive descent without eval/Function.
 * Supports numeric/percent literals, cell refs, ranges, SUM/AVERAGE/MIN/MAX, and + - * / ().
 */
export function evaluateSafeFormula(
  formula: string,
  resolveCellNumeric: (ref: string) => number,
): number {
  const body = formula.trim().startsWith('=')
    ? formula.trim().slice(1).trim()
    : formula.trim();

  if (!body) {
    throw new Error('#ERROR!');
  }

  const tokens = tokenizeFormula(body);
  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token {
    const tok = tokens[pos];
    if (!tok) throw new Error('#ERROR!');
    pos++;
    return tok;
  }

  function parseExpression(): number {
    let left = parseTerm();
    while (true) {
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        consume();
        const right = parseTerm();
        left = tok.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseUnary();
    while (true) {
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        consume();
        const right = parseUnary();
        if (tok.value === '/') {
          if (right === 0) throw new Error('#DIV/0!');
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }
    return left;
  }

  function parseUnary(): number {
    const tok = peek();
    if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const val = parseUnary();
      return tok.value === '-' ? -val : val;
    }
    return parsePrimary();
  }

  function parseFunctionArgs(): number[] {
    const values: number[] = [];
    const nextTok = peek();
    if (nextTok?.type === 'paren' && nextTok.value === ')') {
      consume();
      return values;
    }

    while (true) {
      const first = peek();
      const second = tokens[pos + 1];
      const third = tokens[pos + 2];

      if (
        first?.type === 'ident' &&
        second?.type === 'colon' &&
        third?.type === 'ident'
      ) {
        consume();
        consume();
        consume();
        const refs = expandCellRange(first.value, third.value);
        if (!refs) throw new Error('#REF!');
        for (const r of refs) {
          values.push(resolveCellNumeric(r));
        }
      } else {
        values.push(parseExpression());
      }

      const sep = peek();
      if (sep?.type === 'comma') {
        consume();
        continue;
      }
      if (sep?.type === 'paren' && sep.value === ')') {
        consume();
        break;
      }
      throw new Error('#ERROR!');
    }

    return values;
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error('#ERROR!');

    if (tok.type === 'number' || tok.type === 'percent') {
      consume();
      return tok.value;
    }

    if (tok.type === 'paren' && tok.value === '(') {
      consume();
      const inner = parseExpression();
      const closing = peek();
      if (closing?.type !== 'paren' || closing.value !== ')') {
        throw new Error('#ERROR!');
      }
      consume();
      return inner;
    }

    if (tok.type === 'ident') {
      consume();
      const after = peek();
      if (after?.type === 'paren' && after.value === '(') {
        if (!SUPPORTED_FUNCTIONS.has(tok.value)) {
          throw new Error('#NAME?');
        }
        consume(); // '('
        const args = parseFunctionArgs();
        if (args.length === 0) throw new Error('#ERROR!');
        switch (tok.value) {
          case 'SUM':
            return args.reduce((sum, v) => sum + v, 0);
          case 'AVERAGE':
            return args.reduce((sum, v) => sum + v, 0) / args.length;
          case 'MIN':
            return Math.min(...args);
          case 'MAX':
            return Math.max(...args);
          default:
            throw new Error('#NAME?');
        }
      }

      if (parseCellRef(tok.value)) {
        return resolveCellNumeric(tok.value);
      }
      throw new Error('#NAME?');
    }

    throw new Error('#ERROR!');
  }

  const result = parseExpression();
  if (pos !== tokens.length || !Number.isFinite(result)) {
    throw new Error('#ERROR!');
  }
  return result;
}

/**
 * Evaluates all cells in a worksheet deterministically with cycle detection.
 */
export function evaluateWorksheetCells(
  cells: Readonly<Record<string, SpreadsheetCell>>,
): Readonly<Record<string, EvaluatedCellResult>> {
  const results: Record<string, EvaluatedCellResult> = {};
  const visiting = new Set<string>();

  function evaluateKey(rawKey: string): EvaluatedCellResult {
    const key = rawKey.toUpperCase();
    const cached = results[key];
    if (cached) return cached;

    const cell = cells[key];
    if (!cell || cell.raw === '') {
      const empty: EvaluatedCellResult = {
        raw: '',
        value: '',
        isFormula: false,
      };
      results[key] = empty;
      return empty;
    }

    const trimmed = cell.raw.trim();
    if (!trimmed.startsWith('=')) {
      if (trimmed.endsWith('%')) {
        const pct = Number.parseFloat(trimmed.slice(0, -1));
        if (!Number.isNaN(pct) && /^-?\d+(\.\d+)?%$/.test(trimmed)) {
          const res: EvaluatedCellResult = {
            raw: cell.raw,
            value: pct / 100,
            isFormula: false,
          };
          results[key] = res;
          return res;
        }
      }

      const asNum = Number(trimmed);
      const res: EvaluatedCellResult = {
        raw: cell.raw,
        value: trimmed !== '' && !Number.isNaN(asNum) ? asNum : cell.raw,
        isFormula: false,
      };
      results[key] = res;
      return res;
    }

    if (visiting.has(key)) {
      const cycleErr: EvaluatedCellResult = {
        raw: cell.raw,
        value: '#REF!',
        error: '#REF!',
        isFormula: true,
      };
      results[key] = cycleErr;
      return cycleErr;
    }

    visiting.add(key);
    try {
      const numeric = evaluateSafeFormula(trimmed, (depRef) => {
        const dep = evaluateKey(depRef);
        if (dep.error) throw new Error(dep.error);
        if (typeof dep.value === 'number') return dep.value;
        if (dep.value === '') return 0;
        const parsed = Number(dep.value);
        return Number.isNaN(parsed) ? 0 : parsed;
      });
      const evaluated: EvaluatedCellResult = {
        raw: cell.raw,
        value: numeric,
        isFormula: true,
      };
      results[key] = evaluated;
      return evaluated;
    } catch (err) {
      const code =
        err instanceof Error &&
        (err.message === '#REF!' ||
          err.message === '#DIV/0!' ||
          err.message === '#NAME?' ||
          err.message === '#ERROR!')
          ? err.message
          : '#ERROR!';
      const errorRes: EvaluatedCellResult = {
        raw: cell.raw,
        value: code,
        error: code,
        isFormula: true,
      };
      results[key] = errorRes;
      return errorRes;
    } finally {
      visiting.delete(key);
    }
  }

  for (const key of Object.keys(cells)) {
    evaluateKey(key);
  }

  return results;
}
