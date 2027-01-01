import type { ExpenseResponse, Member, SimilarExpense, SplitStrategy } from '@/types/expense';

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

/** La compra a la que pertenece una fila: las cuotas comparten la de la primera. */
const purchaseId = (e: ExpenseResponse) => e.parentExpenseId ?? e.id;

/**
 * Los parecidos que vale la pena avisar al guardar una copia. El original siempre se parece a
 * su copia y quien tocó "Duplicar" ya lo sabe; cualquier otro sí se avisa.
 */
export function similarExceptSource(similar: SimilarExpense[], source: ExpenseResponse | null): SimilarExpense[] {
  return source ? similar.filter(e => purchaseId(e) !== purchaseId(source)) : similar;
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

/** Dónde ver un parecido que está en un grupo. Con crédito vive en el mes siguiente, salvo los fijos del grupo. */
export function similarInGroupPath(similar: SimilarExpense): string {
  const [year, month] = similar.date.split('-').map(Number);
  const nextMonth = similar.paymentType === 'credit' && similar.recurringTemplateId == null;
  const period = new Date(year, month - 1 + (nextMonth ? 1 : 0), 1);
  return `/groups/${similar.groupId}?year=${period.getFullYear()}&month=${period.getMonth() + 1}&expense=${similar.id}`;
}
