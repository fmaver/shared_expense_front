import type { TFunction } from 'i18next';
import type { Draft } from '@/types/expense';
import { capitalize, formatDayMonthYear, formatWeekdayDayMonth } from '@/utils/format';

/** La fecha del gasto; si la captura no la decía, el día en que se guardó, dicho como tal. */
export function draftDateLabel(draft: Draft, t: TFunction): string {
  const months = t('monthsShort', { returnObjects: true }) as string[];
  if (!draft.date) {
    return t('drafts.savedOn', { date: formatDayMonthYear(new Date(draft.createdAt), months) });
  }
  const weekdays = t('weekdaysShort', { returnObjects: true }) as string[];
  const [year] = draft.date.split('-');
  return capitalize(`${formatWeekdayDayMonth(draft.date, months, weekdays)} ${year}`);
}
