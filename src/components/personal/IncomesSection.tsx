import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { TrendingUp, Plus, Pencil, Trash2, Repeat } from 'lucide-react';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useFabActions } from '@/contexts/FabActionsContext';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { capitalize, formatDayHeading } from '@/utils/format';
import { ledgerRate } from '@/utils/ledgerMoney';
import { ViewAllLink } from './ViewAllLink';
import { ShowMoreButton } from './ShowMoreButton';
import { IncomeDetailDialog, type IncomeChanges } from './IncomeDetailDialog';
import { useProgressiveReveal } from '@/hooks/useProgressiveReveal';
import {
  updateRecurringIncome,
  updateVariableIncome,
  deleteRecurringIncome,
  deleteVariableIncome,
} from '@/api/personal';
import type { IncomeInstanceResponse, PersonalLedgerResponse } from '@/types/expense';

interface IncomesSectionProps {
  ledger: PersonalLedgerResponse;
  year: number;
  month: number;
  refetch: () => void;
  /** Show only the latest N rows (dashboard); omit for the full page. */
  limit?: number;
  /** Target of the "View all" link; shown when there are more rows than `limit`. */
  viewAllTo?: string;
}

export function IncomesSection({ ledger, year, month, refetch, limit, viewAllTo }: IncomesSectionProps) {
  const { t } = useTranslation();
  const monthsShort = t('monthsShort', { returnObjects: true }) as string[];
  const weekdaysLong = t('weekdaysLong', { returnObjects: true }) as string[];
  const { displayMode, setDisplayMode, blueRate, formatAmount } = useCurrency();
  const { personalActions } = useFabActions();

  // The detail sheet; the desktop pencil opens it straight in edit mode
  const [detailIncome, setDetailIncome] = useState<IncomeInstanceResponse | null>(null);
  const [startInEdit, setStartInEdit] = useState(false);
  const openDetail = (income: IncomeInstanceResponse, edit = false) => {
    setStartInEdit(edit);
    setDetailIncome(income);
  };

  /*
    La búsqueda linkea a un ingreso del mes (`?income=:instanceId`): se abre su detalle y el
    parámetro se saca de la URL. Si quedara, cada refetch del ledger (guardar, borrar, cambiar de
    mes y volver) muestra el esqueleto, remonta esta sección y lo abriría otra vez; sin él, tocar
    el mismo resultado de nuevo vuelve a abrirlo. El ref sólo evita el doble efecto de StrictMode y
    se limpia cuando el parámetro ya no está.
    Un id que ya no está en el mes (lo borraron) no abre nada.
  */
  const [searchParams, setSearchParams] = useSearchParams();
  const deepLinkedIncomeId = Number(searchParams.get('income')) || null;
  const openedIncomeId = useRef<number | null>(null);
  useEffect(() => {
    if (deepLinkedIncomeId === null) { openedIncomeId.current = null; return; }
    if (openedIncomeId.current === deepLinkedIncomeId) return;
    const income = ledger.incomes.find(i => i.id === deepLinkedIncomeId);
    if (!income) return;
    openedIncomeId.current = deepLinkedIncomeId;
    setStartInEdit(false);
    setDetailIncome(income);
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.delete('income');
      return next;
    }, { replace: true });
  }, [deepLinkedIncomeId, ledger, setSearchParams]);

  // Confirmation dialog state — replaces window.confirm()
  const [confirm, setConfirm] = useState<{ title: string; description?: string; confirmLabel?: string; destructive?: boolean; onConfirm: () => void } | null>(null);

  // Como en los gastos: primero lo de cada mes, después un bloque por día (el más nuevo arriba) y
  // al final los puntuales viejos de los que no se sabe el día.
  const recurring = ledger.incomes.filter(i => i.source === 'recurring');
  const oneOffs = ledger.incomes
    .filter(i => i.source !== 'recurring')
    .sort((a, b) => (b.incomeDate ?? '').localeCompare(a.incomeDate ?? '') || b.id - a.id);
  const sortedIncomes = [...recurring, ...oneOffs];
  const { visibleCount, hasMore, remaining, showAll } = useProgressiveReveal(limit, sortedIncomes.length);
  const blocks: { heading: string; incomes: IncomeInstanceResponse[] }[] = [];
  for (const income of sortedIncomes.slice(0, visibleCount)) {
    const heading = income.source === 'recurring'
      ? t('personal.fixedHeading')
      : income.incomeDate
        ? formatDayHeading(income.incomeDate, monthsShort, weekdaysLong)
        : t('personal.undatedHeading');
    const last = blocks[blocks.length - 1];
    if (last?.heading === heading) last.incomes.push(income);
    else blocks.push({ heading, incomes: [income] });
  }

  const saveIncome = async (income: IncomeInstanceResponse, changes: IncomeChanges): Promise<boolean> => {
    const { label, amount, currency, incomeDate } = changes;
    if (!label || !Number.isFinite(amount)) return false;
    try {
      if (income.source === 'recurring' && income.recurringIncomeId) {
        await updateRecurringIncome(income.recurringIncomeId, { label, amount, currency }, year, month);
      } else {
        await updateVariableIncome(income.id, { label, amount, currency, incomeDate });
      }
      toast.success(t('toasts.incomeUpdated'));
      refetch();
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update');
      return false;
    }
  };

  const handleDeleteIncome = (income: IncomeInstanceResponse) => {
    setConfirm({
      title: t('personal.deleteIncomeTitle'),
      description: t('personal.deleteIncomeDesc'),
      onConfirm: async () => {
        setConfirm(null);
        try {
          if (income.source === 'recurring' && income.recurringIncomeId) {
            await deleteRecurringIncome(income.recurringIncomeId, year, month);
          } else {
            await deleteVariableIncome(income.id);
          }
          toast.success(t('toasts.incomeDeleted'));
          refetch();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : 'Failed to delete');
        }
      },
    });
  };

  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5 min-w-0">
            <TrendingUp className="h-4 w-4 text-green-600 shrink-0" /><span className="truncate">{t('personal.income')}</span>
          </h2>
          {blueRate !== null && ledger.incomes.some(i => i.currency === 'USD') && (
            <button
              type="button"
              onClick={() => setDisplayMode(displayMode === 'original' ? 'ars' : 'original')}
              className={cn(
                'h-6 px-2 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0',
                displayMode === 'ars'
                  ? 'bg-brand/20 text-brand hover:bg-brand/30'
                  : 'text-muted-foreground border border-border hover:bg-accent hover:text-foreground',
              )}
            >
              {displayMode === 'ars' ? t('expenses.viewOriginal') : t('expenses.viewInARS')}
            </button>
          )}
        </div>
        <div className="flex items-center gap-2.5 shrink-0 ml-auto">
          {hasMore && viewAllTo && <ViewAllLink to={viewAllTo} count={ledger.incomes.length} />}
          {/* Mobile adds via the floating + dial; desktop keeps this button */}
          <Button variant="outline" size="sm" className="hidden lg:inline-flex"
            onClick={() => personalActions?.pick('extra')}>
            <Plus className="h-3.5 w-3.5 mr-1" /><span>{t('personal.add')}</span>
          </Button>
        </div>
      </div>

      {/* Income list */}
      {ledger.incomes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('personal.noIncome')}</p>
      ) : (
        <div className="-mx-4">
          {blocks.map(block => (
            <div key={block.heading}>
              <p className="border-b border-line bg-surface-sunken/40 px-5 py-2 text-[11px] font-bold uppercase tracking-[0.13em] text-muted-1">
                {block.heading}
              </p>
              {block.incomes.map(income => (
                <div
                  key={income.id}
                  className="group flex cursor-pointer touch-manipulation items-center gap-3 border-b border-line px-5 py-3 transition-colors last:border-b-0 [@media(hover:hover)]:hover:bg-brand-wash active:bg-brand-wash"
                  onClick={() => openDetail(income)}
                >
                  <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[12px] bg-positive-wash">
                    <span className="text-[17px] font-bold leading-none text-positive">+</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold leading-tight text-foreground">{capitalize(income.label)}</p>
                    {(income.source === 'recurring' || income.currency === 'USD') && (
                      <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
                        {income.source === 'recurring' && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-chip bg-brand-wash px-1.5 py-0.5 text-[10.5px] font-bold leading-[1.4] text-brand-ink">
                            <Repeat className="h-2.5 w-2.5" aria-hidden="true" />
                            {t('expenses.badgeRecurring2')}
                          </span>
                        )}
                        {income.currency === 'USD' && (
                          <span className="shrink-0 rounded-chip bg-tag-usd-wash px-1.5 py-0.5 text-[10.5px] font-bold leading-[1.4] text-tag-usd">USD</span>
                        )}
                      </div>
                    )}
                  </div>
                  {/* Antes del monto: reservan su lugar aunque no se vean, y al final lo corrían. */}
                  <div
                    className="[@media(hover:none)]:hidden flex items-center gap-1 opacity-0 invisible [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-hover:visible transition-opacity flex-shrink-0"
                    onClick={e => e.stopPropagation()}
                  >
                    <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={t('common.edit')}
                      onClick={() => openDetail(income, true)}>
                      <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={t('common.delete')}
                      onClick={() => handleDeleteIncome(income)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                  <p className="shrink-0 text-right text-[13.5px] font-bold leading-tight tabular-nums text-positive">
                    {formatAmount(income.amount, income.currency)}
                  </p>
                </div>
              ))}
            </div>
          ))}
          {hasMore && <div className="px-4"><ShowMoreButton remaining={remaining} onClick={showAll} /></div>}
        </div>
      )}

      {/* Tap-to-open detail sheet — the mobile edit/delete entry point */}
      <IncomeDetailDialog
        income={detailIncome}
        open={detailIncome !== null}
        onOpenChange={open => { if (!open) setDetailIncome(null); }}
        formatAmount={formatAmount}
        usdRate={ledgerRate(ledger, blueRate)}
        startInEdit={startInEdit}
        onSave={async (income, changes) => {
          const ok = await saveIncome(income, changes);
          if (ok) setDetailIncome(null);
          return ok;
        }}
        onDelete={income => { setDetailIncome(null); handleDeleteIncome(income); }}
        onDuplicate={income => { setDetailIncome(null); personalActions?.duplicateIncome(income); }}
      />

      {/* Confirm dialog (replaces window.confirm) */}
      {confirm && (
        <ConfirmDialog
          open={!!confirm}
          onOpenChange={open => { if (!open) setConfirm(null); }}
          title={confirm.title}
          description={confirm.description}
          confirmLabel={confirm.confirmLabel ?? t('common.delete')}
          onConfirm={confirm.onConfirm}
          destructive={confirm.destructive ?? true}
        />
      )}
    </div>
  );
}
