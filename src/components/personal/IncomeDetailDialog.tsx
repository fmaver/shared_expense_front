import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Repeat, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Cell, DarkBox, DetailAction } from '@/components/ui/DetailSheet';
import { Input } from '@/components/ui/input';
import { CurrencyToggle } from '@/components/ui/CurrencyToggle';
import { capitalize, formatCurrency, formatDayMonthYear } from '@/utils/format';
import { toArs } from '@/utils/ledgerMoney';
import type { IncomeInstanceResponse } from '@/types/expense';

export interface IncomeChanges {
  label: string;
  amount: number;
  currency: 'ARS' | 'USD';
  /** Sólo en un puntual, y sólo si tiene fecha. */
  incomeDate?: string;
}

interface IncomeDetailDialogProps {
  income: IncomeInstanceResponse | null;
  open: boolean;
  /** Abre directo en edición (el lápiz de desktop). */
  startInEdit?: boolean;
  onOpenChange: (open: boolean) => void;
  formatAmount: (amount: number, currency?: string) => string;
  /** La cotización con la que el mes pasa los dólares a pesos. */
  usdRate: number;
  /** Persist an edit; returns true on success so the dialog can leave edit mode. */
  onSave: (income: IncomeInstanceResponse, changes: IncomeChanges) => Promise<boolean>;
  onDelete: (income: IncomeInstanceResponse) => void;
  onDuplicate: (income: IncomeInstanceResponse) => void;
}

/**
 * El detalle de un ingreso, armado como el de un gasto: la cifra en el bloque oscuro, los datos
 * en su tarjeta y las acciones al pie. Un puntual muestra su día; un recurrente, o uno viejo sin
 * día, su mes.
 */
export function IncomeDetailDialog({
  income, open, startInEdit = false, onOpenChange, formatAmount, usdRate, onSave, onDelete, onDuplicate,
}: IncomeDetailDialogProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<'ARS' | 'USD'>('ARS');
  const [date, setDate] = useState('');
  const [saving, setSaving] = useState(false);

  // Reset to view mode with fresh values whenever a different income is opened.
  useEffect(() => {
    if (income) {
      setEditing(startInEdit);
      setLabel(income.label);
      setAmount(String(income.amount));
      setCurrency(income.currency === 'USD' ? 'USD' : 'ARS');
      setDate(income.incomeDate ?? '');
    }
  }, [income, startInEdit]);

  if (!income) return null;

  const isRecurring = income.source === 'recurring';
  const months = t('months', { returnObjects: true }) as string[];
  const monthsShort = t('monthsShort', { returnObjects: true }) as string[];

  // Un ingreso con fecha no puede quedarse sin ella; uno viejo sin fecha puede seguir así.
  const canSave = Boolean(label && amount && (date || !income.incomeDate));

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    const ok = await onSave(income, {
      label, amount: parseFloat(amount), currency, incomeDate: date || undefined,
    });
    setSaving(false);
    if (ok) setEditing(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        variant="panel"
        showCloseButton={false}
        className="gap-0 overflow-x-hidden overflow-y-auto bg-ink p-0 rounded-t-sheet"
      >
        <div className="relative bg-ink px-5 pb-5 pt-4 lg:pt-5">
          <DialogClose
            render={
              <button
                type="button"
                aria-label={t('expenseDetail.close')}
                className="absolute right-4 top-4 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-paper/50 outline-none transition-colors hover:bg-white/10 hover:text-paper focus-visible:ring-2 focus-visible:ring-brand-soft"
              />
            }
          >
            <X className="h-4 w-4" />
          </DialogClose>

          <div className="flex items-start gap-3 pr-8">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-positive-on-dark/[0.14] text-xl font-bold leading-none text-positive-on-dark"
              aria-hidden="true"
            >
              +
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle className="line-clamp-3 break-words text-[15px] font-bold leading-tight text-paper">
                {capitalize(income.label)}
              </DialogTitle>
              <p className="mt-1 truncate text-[11.5px] font-medium text-muted-on-dark">
                {t('personalAdd.incomeTitle')} · {t(isRecurring ? 'personal.recurringBadge' : 'personal.variableBadge')}
              </p>
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <DarkBox
              label={t('expenseDetail.amount')}
              value={`+${formatAmount(income.amount, income.currency)}`}
              tone="positive"
            />
          </div>
        </div>

        <div className="space-y-3 bg-background px-5 pb-5 pt-4">
          {editing ? (
            <>
              <div className="space-y-2 rounded-[16px] border border-line bg-surface p-4">
                <Input value={label} onChange={e => setLabel(e.target.value)} aria-label={t('personalAdd.nameLabel')} />
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    aria-label={t('expenseDetail.amount')}
                  />
                  <CurrencyToggle value={currency} onChange={setCurrency} />
                </div>
                {!isRecurring && (
                  <Input type="date" value={date} onChange={e => setDate(e.target.value)} aria-label={t('expenseDetail.cellDate')} />
                )}
              </div>
              <div className="flex gap-2">
                <DetailAction tone="neutral" onClick={() => setEditing(false)}>{t('common.cancel')}</DetailAction>
                <DetailAction tone="primary" onClick={handleSave} disabled={saving || !canSave}>
                  {saving ? '…' : t('common.save')}
                </DetailAction>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-[16px] border border-line bg-surface px-4">
                {income.incomeDate ? (
                  <Cell label={t('expenseDetail.cellDate')} value={formatDayMonthYear(income.incomeDate, monthsShort)} />
                ) : (
                  <Cell label={t('incomeDetail.month')} value={`${months[income.month - 1] ?? ''} ${income.year}`} />
                )}
                <Cell
                  label={t('expenseDetail.cellRepeats')}
                  value={isRecurring ? (
                    <span className="inline-flex items-center gap-1">
                      <Repeat className="h-3 w-3 text-muted-1" strokeWidth={2.4} aria-hidden="true" />
                      {t('expenseDetail.repeatsMonthly')}
                    </span>
                  ) : t('incomeDetail.once')}
                />
                {income.currency === 'USD' && (
                  <Cell label={t('incomeDetail.inPesos')} value={formatCurrency(toArs(income.amount, 'USD', usdRate))} />
                )}
              </div>
              <div className="flex gap-2">
                <DetailAction tone="primary" onClick={() => setEditing(true)}>{t('common.edit')}</DetailAction>
                {/* Un ingreso fijo ya vuelve solo cada mes: no hay nada que duplicar. */}
                {!isRecurring && (
                  <DetailAction tone="neutral" onClick={() => onDuplicate(income)}>{t('common.duplicate')}</DetailAction>
                )}
                <DetailAction tone="danger" onClick={() => onDelete(income)}>{t('expenseDetail.delete')}</DetailAction>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
