/*
  Espejo de service_layer/search_query.py: mismas palabras, mismos acentos, mismo monto. La lupa
  del mes filtra en el cliente con esto y la general le pregunta al backend; tienen que coincidir.
*/
import type { ExpenseResponse, ExpenseSearchResult } from '@/types/expense';

const ACCENTS_FROM = 'áàâäéèêëíìîïóòôöúùûüñç';
const ACCENTS_TO = 'aaaaeeeeiiiioooouuuunc';
const MIN_TEXT_LENGTH = 2;

export function normalize(text: string): string {
  let out = '';
  for (const ch of text.toLowerCase()) {
    const i = ACCENTS_FROM.indexOf(ch);
    out += i >= 0 ? ACCENTS_TO[i] : ch;
  }
  return out;
}

export function parseAmount(text: string): number | null {
  const v = text.trim();
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(v) || /^\d+(,\d{1,2})?$/.test(v)) {
    return Number(v.replace(/\./g, '').replace(',', '.'));
  }
  if (/^\d+\.\d{1,2}$/.test(v)) return Number(v);
  return null;
}

export interface ParsedQuery {
  terms: string[];
  amount: number | null;
}

export function parseQuery(q: string): ParsedQuery | null {
  const stripped = q.trim();
  const amount = parseAmount(stripped);
  if (amount === null && stripped.length < MIN_TEXT_LENGTH) return null;
  const terms = normalize(stripped).split(/\s+/).filter(Boolean);
  return terms.length ? { terms, amount } : null;
}

/**
 * Los movimientos entre personas (préstamos y pagos al saldar) no son gastos: la API no manda su
 * emoji, y como nadie les eligió categoría se buscan también por cómo los llama la app.
 */
export const MOVEMENTS: Record<string, { emoji: string; words: string[] }> = {
  prestamo: { emoji: '🤝', words: ['prestamos', 'transferencias'] },
  balance: { emoji: '⚖️', words: ['balances'] },
};

/** Sólo el comienzo de la palabra y con 4 letras: "fer" es una persona, no toda "transferencia". */
function namesMovement(term: string, category: string): boolean {
  return term.length >= 4 && (MOVEMENTS[category]?.words.some(w => w.startsWith(term)) ?? false);
}

/**
 * Quiénes recibieron la plata de un préstamo o de un pago al saldar: sólo lo dice la división. En
 * un gasto común no aplica — participar no es recibir, y buscar un nombre traería todo.
 */
export function receiverIds(expense: Pick<ExpenseResponse, 'category' | 'payerId' | 'splitStrategy'>): number[] {
  const { category, payerId, splitStrategy: split } = expense;
  if (!(category in MOVEMENTS) || split.type === 'equal') return [];
  const parts = split.type === 'exact' ? split.amounts : split.percentages;
  return Object.entries(parts ?? {})
    .filter(([id, part]) => part > 0 && Number(id) !== payerId)
    .map(([id]) => Number(id));
}

/** ¿Coincide un gasto? `fields` son los textos donde buscar (descripción, pagador, quien recibió). */
export function matchesQuery(fields: string[], amount: number, q: ParsedQuery, category = ''): boolean {
  const haystack = fields.map(normalize);
  const byText = q.terms.every(term => haystack.some(f => f.includes(term)) || namesMovement(term, category));
  const byAmount = q.amount !== null && Math.abs(amount - q.amount) < 0.005;
  return byText || byAmount;
}

export interface HighlightPart {
  text: string;
  match: boolean;
}

/**
 * Parte `text` en tramos marcando las coincidencias de cada palabra de `query`, comparando
 * con la misma normalización que el resto de la búsqueda (sin acentos, minúsculas) pero
 * devolviendo el texto **original** (con acentos) — sólo el fondo del resaltado cambia.
 * El término numérico de un monto (p. ej. buscar "500") nunca se resalta: no tiene sentido
 * resaltar una coincidencia de texto que en realidad vino por monto.
 */
export function highlightParts(text: string, query: string): HighlightPart[] {
  const parsed = parseQuery(query);
  if (!parsed) return [{ text, match: false }];
  const terms = parsed.terms.filter(term => parseAmount(term) === null);
  if (!terms.length) return [{ text, match: false }];

  // `normalize` reemplaza cada carácter uno a uno (sin cambiar la longitud), así que la
  // posición en `norm` es la misma posición en `text` — podemos marcar por índice y después
  // devolver el texto original con sus acentos intactos.
  const norm = normalize(text);
  const marks = new Array<boolean>(text.length).fill(false);
  for (const term of terms) {
    if (!term) continue;
    let idx = norm.indexOf(term);
    while (idx !== -1) {
      for (let i = idx; i < idx + term.length; i++) marks[i] = true;
      idx = norm.indexOf(term, idx + 1);
    }
  }

  const parts: HighlightPart[] = [];
  let i = 0;
  while (i < text.length) {
    let j = i;
    while (j < text.length && marks[j] === marks[i]) j++;
    parts.push({ text: text.slice(i, j), match: marks[i] });
    i = j;
  }
  return parts.length ? parts : [{ text, match: false }];
}

/** Saca el sufijo " (n/N)" de una descripción de cuota, si lo tiene. */
export function baseDescription(desc: string): string {
  return desc.replace(/\s\(\d+\/\d+\)$/, '');
}

export type PurchaseKind = 'installments' | 'recurring' | 'single';

export interface Purchase {
  key: string;
  kind: PurchaseKind;
  /**
   * La fila que representa a la compra (y le da el día y el orden):
   * - cuotas: la de menor `installmentNo` — su `date` es la fecha de compra;
   * - recurrente: la ocurrencia más reciente cuyo período ya llegó (≤ mes actual), o la más
   *   vieja si todas son futuras.
   */
  first: ExpenseSearchResult;
  /** Cuotas por `installmentNo`; ocurrencias de un recurrente, del período más nuevo al más viejo. */
  items: ExpenseSearchResult[];
}

const periodIndex = (r: ExpenseSearchResult) => r.periodYear * 12 + (r.periodMonth - 1);

/** ¿El período de `r` todavía no llegó? (un mes futuro que existe porque alguien miró adelante) */
export function isFuturePeriod(r: ExpenseSearchResult, now: Date = new Date()): boolean {
  return periodIndex(r) > now.getFullYear() * 12 + now.getMonth();
}

/** Las plantillas viven en tablas distintas y sus ids se repiten: cada `kind` tiene su letra. */
const RECURRING_KEY: Record<ExpenseSearchResult['kind'], string> = {
  expense: 'r',
  recurring_personal: 'rp',
  income: 'ri',
};

function purchaseKey(r: ExpenseSearchResult): string {
  if (r.recurringTemplateId != null) {
    return `${r.groupId}:${RECURRING_KEY[r.kind]}:${r.recurringTemplateId}`;
  }
  return `${r.groupId}:${r.parentExpenseId ?? `${r.kind}:${r.id}`}`;
}

/**
 * Agrupa resultados de búsqueda por compra original: todas las cuotas de un mismo
 * `parentExpenseId` (dentro del mismo grupo) van juntas, y todos los meses de un mismo
 * recurrente (`recurringTemplateId`, del grupo, fijo personal o ingreso) también. Lo demás es su propia
 * "compra" de un solo ítem. Conserva el orden de llegada de la primera aparición de cada compra.
 * `now` es para elegir el `first` de un recurrente; por defecto, hoy.
 */
export function groupPurchases(results: ExpenseSearchResult[], now: Date = new Date()): Purchase[] {
  const byKey = new Map<string, Purchase>();
  const order: string[] = [];
  for (const r of results) {
    const key = purchaseKey(r);
    let purchase = byKey.get(key);
    if (!purchase) {
      const kind: PurchaseKind = r.recurringTemplateId != null
        ? 'recurring'
        : r.installments > 1 ? 'installments' : 'single';
      purchase = { key, kind, first: r, items: [] };
      byKey.set(key, purchase);
      order.push(key);
    }
    purchase.items.push(r);
  }
  return order.map(key => {
    const purchase = byKey.get(key)!;
    if (purchase.kind === 'recurring') {
      purchase.items.sort((a, b) => periodIndex(b) - periodIndex(a) || b.id - a.id);
      purchase.first = purchase.items.find(item => !isFuturePeriod(item, now))
        ?? purchase.items[purchase.items.length - 1];
    } else {
      purchase.items.sort((a, b) => a.installmentNo - b.installmentNo);
      purchase.first = purchase.items[0];
    }
    return purchase;
  });
}
