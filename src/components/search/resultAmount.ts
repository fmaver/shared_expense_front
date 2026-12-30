import type { ExpenseSearchResult } from '@/types/expense';

/** Monto de una fila de búsqueda: un ingreso va en verde y con "+", para distinguirlo de un gasto. */
export function resultAmount(result: ExpenseSearchResult, formatted: string): { text: string; className: string } {
  return result.kind === 'income'
    ? { text: `+${formatted}`, className: 'text-positive' }
    : { text: formatted, className: 'text-foreground' };
}
