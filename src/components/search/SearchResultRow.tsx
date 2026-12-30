import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { useCurrency } from '@/contexts/CurrencyContext';
import { MOVEMENTS, highlightParts } from '@/utils/search';
import { GroupChip } from '@/components/search/GroupChip';
import { resultAmount } from '@/components/search/resultAmount';
import type { ExpenseSearchResult } from '@/types/expense';

/** Emoji de categoría cuando no hay uno conocido — nunca "·" ni iniciales. */
export const FALLBACK_EMOJI = '🧾';

/** Los ingresos no tienen categoría: llevan el 💰 del "Cargar Ingreso" del chatbot. */
export const INCOME_EMOJI = '💰';

/** Resalta las coincidencias de `query` dentro de `text` (ver `highlightParts`). */
export function Highlighted({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlightParts(text, query).map((part, i) => (
        <Fragment key={i}>
          {part.match ? (
            <mark className="rounded-[3px] bg-brand-wash-line text-inherit">{part.text}</mark>
          ) : (
            part.text
          )}
        </Fragment>
      ))}
    </>
  );
}

/**
 * Fila de resultado V8 (ADDENDUM-violeta.md, "Ajuste V8"): emoji de categoría, título
 * resaltado, chip de grupo (sólo en `scope: 'all'`) + "pagó X" (o "tuyo" en personal), y a
 * la derecha el monto con el estado en texto debajo, sin pastilla. Sin chip de mes: el
 * encabezado del día ya lo dice.
 */
export function SearchResultRow({ result, emoji, query, scope, archived, tabIndex, onSelect }: {
  result: ExpenseSearchResult;
  emoji?: string;
  query: string;
  scope: 'all' | 'group';
  archived: boolean;
  /** -1 mientras el overlay está cerrado, para que el tab no entre en filas invisibles. */
  tabIndex?: number;
  onSelect: () => void;
}) {
  const { t } = useTranslation();
  const { formatAmount } = useCurrency();
  const isRecurringPersonal = result.kind === 'recurring_personal';
  const isIncome = result.kind === 'income';
  const isPersonal = result.groupType === 'personal';
  const amount = resultAmount(result, formatAmount(result.amount, result.currency));

  let status: { text: string; className: string } | null = null;
  if (!isRecurringPersonal && result.periodSettled !== null) {
    if (result.periodSettled) {
      // En un préstamo la "parte" es todo el monto de quien lo recibió: no dice nada.
      status = result.yourShare !== null && result.yourShare > 0 && !(result.category in MOVEMENTS)
        ? { text: t('search.yourShare', { amount: formatAmount(result.yourShare, result.currency) }), className: 'text-muted-1' }
        : { text: t('search.settled'), className: 'text-positive' };
    } else {
      status = { text: t('search.unsettled'), className: 'text-negative' };
    }
  }

  return (
    <button
      type="button"
      tabIndex={tabIndex}
      onClick={onSelect}
      className="flex w-full cursor-pointer items-start gap-3 border-b border-line-soft px-4 py-3 text-left last:border-b-0 hover:bg-surface-sunken/60"
    >
      <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[11px] bg-surface-sunken text-lg leading-none">
        {emoji ?? FALLBACK_EMOJI}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-semibold text-foreground">
          <Highlighted text={result.description} query={query} />
        </span>
        <span className="mt-[5px] flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] font-medium text-muted-2">
          {isRecurringPersonal ? (
            <>
              {/* Lo personal también lleva su chip en "Todo" (spec V8). */}
              {scope === 'all' && (
                <GroupChip name={result.groupName} groupId={result.groupId} groupType="personal" archived={false} />
              )}
              <span>{scope === 'all' ? `· ${t('search.everyMonthInline')}` : t('search.everyMonth')}</span>
            </>
          ) : (
            <>
              {scope === 'all' && (
                <GroupChip name={result.groupName} groupId={result.groupId} groupType={result.groupType} archived={archived} />
              )}
              <span className="min-w-0 truncate">
                {scope === 'all' && '· '}
                {isIncome
                  ? t('search.income')
                  : isPersonal ? t('search.yours') : (
                    <>
                      {t('search.paidBy')} <Highlighted text={result.payerName} query={query} />
                      {result.receiverName && <> {t('search.paidTo')} <Highlighted text={result.receiverName} query={query} /></>}
                    </>
                  )}
              </span>
            </>
          )}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className={`block text-[13.5px] font-bold tabular-nums ${amount.className}`}>
          {amount.text}
        </span>
        {status && (
          <span className={`mt-1 block text-[10.5px] font-semibold ${status.className}`}>{status.text}</span>
        )}
      </span>
    </button>
  );
}
