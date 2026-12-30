import { baseDescription } from '@/utils/search';
import type { ExpenseResponse, Member, SplitStrategy } from '@/types/expense';

/**
 * El total de la compra: una cuota trae sólo su parte, sin redondear, así que multiplicarla
 * puede dejar 12,530000000000001 en el campo del monto.
 */
export function purchaseTotal(expense: ExpenseResponse): number {
  if (expense.paymentType !== 'credit' || expense.installments <= 1) return expense.amount;
  return Math.round(expense.amount * expense.installments * 100) / 100;
}

/** Movimientos que no carga una persona como gasto: no hay nada que duplicar. */
const INTERNAL_CATEGORIES = new Set(['balance', 'prestamo']);

/** Lo que se repite solo ya vuelve cada mes, y lo interno no es un gasto. */
export function canDuplicateExpense(expense: ExpenseResponse): boolean {
  return expense.recurringTemplateId == null && !INTERNAL_CATEGORIES.has(expense.category);
}

/**
 * Si dos filas son la misma compra. Las cuotas se comparan por sus datos y no por
 * `parentExpenseId`: las listas del mes lo devuelven vacío.
 */
function samePurchase(a: ExpenseResponse, b: ExpenseResponse): boolean {
  if (a.id === b.id) return true;
  return a.paymentType === 'credit' && b.paymentType === 'credit'
    && a.installments > 1 && a.installments === b.installments
    && a.installmentNo !== b.installmentNo
    && a.date === b.date
    && Math.abs(a.amount - b.amount) < 0.01
    && baseDescription(a.description) === baseDescription(b.description);
}

/**
 * Los parecidos que vale la pena avisar al guardar una copia. El original siempre se parece a
 * su copia y quien tocó "Duplicar" ya lo sabe; cualquier otro sí se avisa.
 */
export function similarExceptSource(similar: ExpenseResponse[], source: ExpenseResponse | null): ExpenseResponse[] {
  return source ? similar.filter(e => !samePurchase(e, source)) : similar;
}

/**
 * El reparto del original, si todavía se puede usar. Si nombra a alguien que ya no está en el
 * grupo vuelve a partes iguales: el formulario no lo mostraría y el gasto le quedaría asignado.
 */
export function splitForCopy(split: SplitStrategy, members: Member[]): SplitStrategy {
  const ids = [
    ...Object.keys(split.percentages ?? {}),
    ...Object.keys(split.amounts ?? {}),
    ...(split.participantIds ?? []),
  ].map(Number);
  return ids.every(id => members.some(m => m.id === id)) ? split : { type: 'equal' };
}
