import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { Segmented } from '@/components/ui/Segmented';
import { useCurrency } from '@/contexts/CurrencyContext';
import { usePersonalContext } from '@/hooks/usePersonalContext';
import { AmountInput } from '@/components/expenses/AmountInput';
import { DescriptionInput } from '@/components/expenses/DescriptionInput';
import { FromPhotoPill, ReceiptRow, SaveForLaterButton, ScanReading, ScanReviewNotice } from '@/components/expenses/ScanReview';
import { draftFields, useReceiptScan } from '@/hooks/useReceiptScan';
import { FEATURE_RECEIPTS } from '@/config/features';
import { CategoryChips } from '@/components/expenses/CategoryChips';
import { ContextCard, ContextDateRow, ContextRow } from '@/components/expenses/ContextRows';
import {
  PaymentPicker, PickerOverlay, StartMonthPicker,
} from '@/components/expenses/ContextPickers';
import {
  formatCurrency, formatDate, formatDayMonth, formatKeypadAmount, parseKeypadAmount,
} from '@/utils/format';
import { checkSimilarExpenses, createExpense, type ExpenseDraft } from '@/api/expenses';
import { baseDescription } from '@/utils/search';
import { purchaseTotal, similarExceptSource, similarInGroupPath } from '@/utils/duplicate';
import { createRecurringPersonalExpense } from '@/api/personal';
import type {
  CategoryWithEmoji, ExpenseResponse, RecurringPersonalExpenseInstanceResponse, SimilarExpense,
} from '@/types/expense';

/** Una vez, o todos los meses. */
type Kind = 'expense' | 'fixed';
type Picker = null | 'payment' | 'start';

interface PersonalExpenseSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialKind: Kind;
  year: number;
  month: number;
  categories: CategoryWithEmoji[];
  existingRecurring: RecurringPersonalExpenseInstanceResponse[];
  /** Vuelve a la matriz: lo que se eligió ahí se puede cambiar sin cerrar todo. */
  onBack: () => void;
  onSaved: () => void;
  /** Un gasto que se duplica: la hoja abre con sus datos y fecha de hoy. */
  duplicateFrom?: ExpenseResponse | null;
  /** Una foto de ticket elegida desde el "+" (V6.6): la hoja abre leyéndola. */
  scanFile?: File | null;
  /** El borrador ya leído de `scanFile` (carga rápida): se aplica sin volver a leer la foto. */
  scanDraft?: ExpenseDraft | null;
}

/**
 * Un gasto tuyo: el que pasó una vez, o el que pasa todos los meses.
 *
 * Es su propia hoja y no la del grupo. La del grupo pregunta quién pagó y cómo se reparte, y
 * acá las dos respuestas son siempre la misma —vos, entero—, así que preguntarlas era hacer
 * tipear lo obvio. Lo que sí cambia es si el gasto vuelve el mes que viene, y eso es el
 * segmented de arriba: de él dependen la fecha, el pago y las cuotas.
 */
export function PersonalExpenseSheet({
  open, onOpenChange, initialKind, year, month, categories,
  existingRecurring, onBack, onSaved, duplicateFrom = null, scanFile = null, scanDraft = null,
}: PersonalExpenseSheetProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { blueRate } = useCurrency();
  const { personalGroupId, currentMemberId } = usePersonalContext();

  const months = t('months', { returnObjects: true }) as string[];
  const monthsShort = t('monthsShort', { returnObjects: true }) as string[];

  const [kind, setKind] = useState<Kind>(initialKind);
  const [amountText, setAmountText] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [currency, setCurrency] = useState<'ARS' | 'USD'>('ARS');
  const [date, setDate] = useState(formatDate(new Date()));
  const [paymentType, setPaymentType] = useState<'debit' | 'credit'>('debit');
  const [installments, setInstallments] = useState(1);
  const [startYear, setStartYear] = useState(year);
  const [startMonth, setStartMonth] = useState(month);
  const [picker, setPicker] = useState<Picker>(null);
  const [duplicate, setDuplicate] = useState<SimilarExpense | 'fixed' | null>(null);
  const [error, setError] = useState('');
  const descriptionRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const scan = useReceiptScan(personalGroupId);
  /*
    La foto que llegó desde el "+", esperando al grupo personal: la hoja puede abrir antes de
    que `usePersonalContext` lo resuelva, y sin grupo no hay contra quién leer el ticket.
  */
  /* `file` puede faltar cuando viene un borrador ya leído (carga rápida) cuya foto no bajó. */
  const [pendingScan, setPendingScan] = useState<{ file: File | null } | null>(null);
  /*
    "Dejar para después" solo con una foto en juego y sin un borrador abierto: revisar un
    borrador no ofrece guardarlo de nuevo. La foto que espera al grupo personal también vale:
    guardarla como borrador no necesita grupo.
  */
  const laterFile = scan.scannedFile ?? pendingScan?.file ?? null;
  const canSaveForLater = laterFile !== null && !scanDraft;
  const saveForLater = () => scan.saveForLater(() => { setPendingScan(null); onOpenChange(false); }, laterFile);

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    setAmountText('');
    setDescription('');
    setCurrency('ARS');
    setDate(formatDate(new Date()));
    setPaymentType('debit');
    setInstallments(1);
    setStartYear(year);
    setStartMonth(month);
    setPicker(null);
    setDuplicate(null);
    setError('');
    scan.reset();
    setPendingScan(scanFile || scanDraft ? { file: scanFile } : null);
    if (duplicateFrom) {
      // Una cuota trae su parte y el "(2/6)" en el nombre: la copia es la compra entera.
      setAmountText(formatKeypadAmount(purchaseTotal(duplicateFrom)));
      setDescription(baseDescription(duplicateFrom.description));
      setCategory(duplicateFrom.category);
      setCurrency(duplicateFrom.currency === 'USD' ? 'USD' : 'ARS');
      setPaymentType(duplicateFrom.paymentType);
      setInstallments(duplicateFrom.installments);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialKind, year, month]);

  useEffect(() => {
    if (!open || !pendingScan || !personalGroupId) return;
    setPendingScan(null);
    scanImage(pendingScan.file, scanDraft ?? undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pendingScan, personalGroupId]);

  /* Las categorías llegan por red: sin esto el guardado se traba en una validación invisible. */
  useEffect(() => {
    if (open && categories.length > 0) setCategory(c => c || categories[0].name);
  }, [open, categories]);

  const amount = parseKeypadAmount(amountText);

  /**
   * La foto del ticket, también acá.
   *
   * Es el mismo `parse-image` del grupo, apuntado al grupo personal: una expensa o un ticket
   * de súper se escanea igual sea tuyo o compartido. Lo que no aplica se descarta solo — un
   * gasto fijo no tiene fecha ni cuotas, así que de la foto se queda con el monto, el nombre
   * y la categoría.
   */
  const scanImage = async (file: File | null, preRead?: ExpenseDraft) => {
    if (!personalGroupId || scan.isScanning()) return;
    setError('');
    try {
      await scan.scan(file, draft => {
        if (draft.amount != null) setAmountText(formatKeypadAmount(draft.amount));
        setDescription(draft.description);
        setCategory(draft.category);
        setCurrency(draft.currency === 'USD' ? 'USD' : 'ARS');
        // Un gasto fijo no tiene fecha ni cuotas: de la foto se queda con monto, nombre y rubro.
        if (kind === 'expense') {
          setDate(draft.date);
          setPaymentType(draft.paymentType);
          setInstallments(draft.installments);
        }
        const fields = draftFields(draft, { payment: kind === 'expense' });
        return kind === 'expense' ? fields : fields.filter(f => f !== 'date');
      }, preRead);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('expenseForm.scanFailed'));
    }
  };

  // Pegar una captura escanea, igual que en la hoja del grupo.
  const handlePaste = (e: React.ClipboardEvent) => {
    const image = Array.from(e.clipboardData.files).find(f => f.type.startsWith('image/'));
    if (image) { e.preventDefault(); scanImage(image); }
  };

  const dateLabel = (() => {
    const today = formatDate(new Date());
    const yesterday = formatDate(new Date(Date.now() - 86400e3));
    if (date === today) return `${t('expenseForm.pillToday')} · ${formatDayMonth(date, monthsShort)}`;
    if (date === yesterday) return `${t('expenseForm.pillYesterday')} · ${formatDayMonth(date, monthsShort)}`;
    return formatDayMonth(date, monthsShort);
  })();

  // Crédito en 1 cuota también es crédito: antes caía en "Débito" por el `> 1`.
  const paymentLabel = paymentType === 'credit'
    ? t('expenseForm.pillInstallments', { count: installments })
    : t('expenseForm.debit');

  const startLabel = `${months[startMonth - 1] ?? ''} ${startYear}`;
  // La fila lo muestra como título; la nota lo mete en una oración, y ahí va en minúscula.
  const startLabelInline = startLabel.toLocaleLowerCase();

  /** El parecido, si está en un grupo y no acá en lo personal. */
  const duplicateGroup = duplicate && duplicate !== 'fixed'
    && duplicate.groupId != null && duplicate.groupId !== personalGroupId ? duplicate : null;

  const save = async (skipDuplicateCheck = false) => {
    setError('');
    if (amount <= 0) { setError(t('expenseForm.amountRequired')); return; }
    // El foco va al campo dentro del mismo tap, así en iOS se abre el teclado ahí.
    if (!description.trim()) {
      setError(t('expenseForm.descriptionRequired'));
      descriptionRef.current?.focus();
      return;
    }
    if (!category) { setError(t('expenseForm.categoryRequired')); return; }
    if (!personalGroupId || !currentMemberId) return;

    setSaving(true);
    try {
      if (kind === 'fixed') {
        if (!skipDuplicateCheck) {
          const clash = existingRecurring.some(
            e => e.label.trim().toLocaleLowerCase() === description.trim().toLocaleLowerCase()
              && Math.abs(e.amount - amount) < 0.01,
          );
          if (clash) { setDuplicate('fixed'); return; }
        }
        await createRecurringPersonalExpense({
          label: description.trim(),
          amount,
          categoryName: category,
          startYear,
          startMonth,
          currency,
        });
      } else {
        if (!skipDuplicateCheck) {
          const [y, m] = date.split('-').map(Number);
          const { data: similar, error: similarError } = await checkSimilarExpenses(
            personalGroupId, y, m, amount, description.trim(), date, currency,
          );
          // Si el chequeo de duplicados no respondió (red, token vencido), no seguimos de largo
          // como si no hubiera match: eso dejaría pasar un duplicado en silencio. Mejor frenar
          // y que reintente, igual que cualquier otro fallo de red en este formulario.
          if (similarError) { setError(t('expenseForm.duplicateCheckFailed')); return; }
          const others = similarExceptSource(similar ?? [], duplicateFrom);
          if (others.length > 0) { setDuplicate(others[0]); return; }
        }
        const { error: apiError } = await createExpense(personalGroupId, {
          description: description.trim(),
          amount,
          date,
          category: { name: category },
          payerId: currentMemberId,
          paymentType,
          installments: paymentType === 'credit' ? installments : 1,
          currency,
          splitStrategy: { type: 'equal' },
        });
        if (apiError) { setError(apiError); return; }
      }
      toast.success(t('toasts.expenseAdded'));
      onOpenChange(false);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 rounded-t-sheet" showCloseButton={false} onPaste={handlePaste}>
        {/* ── Barra superior: qué estás cargando, y cómo volver a elegir ────────────── */}
        <div className="flex items-center justify-between gap-2 px-5 pb-2 pt-1">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label={t('common.cancel')}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-1 hover:bg-surface-sunken hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <DialogTitle className="text-[13px] font-bold text-foreground">
              {t(duplicateFrom ? 'expenseForm.duplicateExpense' : 'personalAdd.expenseTitle')}
            </DialogTitle>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onBack}
              className="h-8 cursor-pointer rounded-full bg-brand-wash px-2.5 text-[11px] font-bold text-brand-ink transition-opacity hover:opacity-80"
            >
              {t('personalAdd.change')}
            </button>
          </div>
        </div>

        <div className="max-h-[calc((100dvh-var(--keyboard-inset,0px))*0.88-3rem)] overflow-y-auto px-5 pb-5">
          {(scan.scanning || pendingScan) && <ScanReading receipt={scan.receipt} />}
          {(scan.scanning || pendingScan) && canSaveForLater && (
            <SaveForLaterButton saving={scan.savingDraft} onClick={saveForLater} className="mt-4" />
          )}
          <div hidden={scan.scanning || pendingScan !== null}>
          <ScanReviewNotice receipt={scan.receipt} confidence={scan.confidence} />
          {/* ── Una vez, o todos los meses ─────────────────────────────────────────── */}
          <Segmented
            value={kind}
            onChange={setKind}
            options={[
              { value: 'expense', label: t('personalAdd.segmentOnce') },
              { value: 'fixed', label: t('personalAdd.segmentFixed') },
            ]}
          />

          {/* ── El monto ───────────────────────────────────────────────────────────── */}
          <div className="pt-5 text-center">
            <AmountInput
              value={amountText}
              onChange={v => { setAmountText(v); scan.touch('amount'); if (duplicate) setDuplicate(null); }}
            />
            {scan.fromPhoto.has('amount') && <div className="mt-1.5 flex justify-center"><FromPhotoPill /></div>}

            <div className="mt-2.5 flex justify-center gap-1.5">
              {(['ARS', 'USD'] as const).map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => { setCurrency(c); if (duplicate) setDuplicate(null); }}
                  className={cn(
                    'h-7 cursor-pointer rounded-pill px-3 text-[11.5px] font-bold transition-colors',
                    currency === c
                      ? 'bg-primary text-primary-foreground'
                      : 'border border-line-strong text-muted-1',
                  )}
                >
                  {c === 'USD' && blueRate ? t('expenseForm.blueRate', { rate: Math.round(blueRate) }) : c}
                </button>
              ))}
            </div>
          </div>

          <DescriptionInput
            ref={descriptionRef}
            value={description}
            fromPhoto={scan.fromPhoto.has('description')}
            invalid={error === t('expenseForm.descriptionRequired')}
            onChange={value => {
              setDescription(value);
              scan.touch('description');
              if (error === t('expenseForm.descriptionRequired')) setError('');
              if (duplicate) setDuplicate(null);
            }}
          />
          {scan.fromPhoto.has('description') && <div className="mt-1.5 flex justify-center"><FromPhotoPill /></div>}

          <CategoryChips
            className="mt-4"
            categories={categories}
            value={category}
            onChange={setCategory}
          />

          {/* ── El contexto, según si vuelve o no ──────────────────────────────────── */}
          {kind === 'expense' ? (
            <ContextCard className="mt-3">
              <ContextDateRow
                label={t('personalAdd.rowWhen')}
                value={dateLabel}
                date={date}
                onChange={d => { setDate(d); scan.touch('date'); if (duplicate) setDuplicate(null); }}
                badge={scan.fromPhoto.has('date') ? <FromPhotoPill /> : undefined}
              />
              <ContextRow
                label={t('personalAdd.rowPayment')}
                value={paymentLabel}
                onClick={() => setPicker('payment')}
                badge={scan.fromPhoto.has('payment') ? <FromPhotoPill /> : undefined}
              />
              {FEATURE_RECEIPTS && <ReceiptRow receipt={scan.receipt} onAttach={scan.attach} />}
            </ContextCard>
          ) : (
            <>
              <p className="mt-3 text-[11.5px] font-medium leading-[1.45] text-muted-2">
                {t('personalAdd.fixedNoDate')}
              </p>
              <ContextCard className="mt-2">
                <ContextRow
                  label={t('personalAdd.rowSince')}
                  value={startLabel}
                  onClick={() => setPicker('start')}
                />
              </ContextCard>
              <p className="mt-2 text-[11.5px] font-medium leading-[1.45] text-muted-2">
                {t('personalAdd.fixedSinceNote', { month: startLabelInline })}
              </p>
              <p className="mt-3 rounded-card border border-brand-wash-line bg-brand-wash px-3.5 py-3 text-[11.5px] font-medium leading-[1.5] text-brand-ink">
                {t('personalAdd.fixedCreditWarning')}
              </p>
            </>
          )}

          {/* ── Esto ya está cargado ───────────────────────────────────────────────── */}
          {duplicate && (
            <div className="mt-3 rounded-card border border-negative-wash-line bg-negative-wash p-3.5">
              <p className="text-[13px] font-bold text-negative-ink">{t('personalAdd.duplicateTitle')}</p>
              <p className="mt-1 text-[11.5px] font-medium leading-[1.5] text-negative-ink/85">
                {duplicate === 'fixed'
                  ? t('personalAdd.duplicateFixedDesc')
                  : t(duplicateGroup ? 'personalAdd.duplicateInGroupDesc' : 'personalAdd.duplicateDesc', {
                      group: duplicateGroup?.groupName,
                      description: duplicate.description,
                      date: formatDayMonth(duplicate.date, monthsShort),
                      amount: formatCurrency(purchaseTotal(duplicate), duplicate.currency),
                    })}
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    navigate(duplicateGroup
                      ? similarInGroupPath(duplicateGroup)
                      : `/personal/expenses?year=${year}&month=${month}`);
                  }}
                  className="h-9 flex-1 cursor-pointer rounded-pill bg-primary text-[12px] font-bold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  {t('personalAdd.duplicateSeeExisting')}
                </button>
                <button
                  type="button"
                  onClick={() => { setDuplicate(null); save(true); }}
                  className="h-9 shrink-0 cursor-pointer rounded-pill border border-negative/40 px-3.5 text-[12px] font-bold text-negative-ink transition-colors hover:bg-negative-wash"
                >
                  {t('personalAdd.duplicateSaveAnyway')}
                </button>
              </div>
            </div>
          )}

          {/* El de la descripción se muestra pegado al campo, no acá abajo. */}
          {error && error !== t('expenseForm.descriptionRequired') && (
            <p className="mt-3 rounded-[12px] border border-negative-wash-line bg-negative-wash px-3 py-2 text-[12px] font-semibold text-negative-ink">
              {error}
            </p>
          )}

          {/* Pegado abajo: con el teclado del celular abierto, "Guardar" sigue a la vista. */}
          <div className="sticky bottom-0 -mx-5 mt-3 bg-popover px-5 pb-1 pt-2">
            <button
              type="button"
              onClick={() => save()}
              disabled={saving || duplicate !== null || scan.savingDraft}
              className="h-12 w-full cursor-pointer rounded-[14px] bg-brand text-[13.5px] font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving
                ? t('expenseForm.saving')
                : t(kind === 'fixed' ? 'personalAdd.saveFixed' : 'personalAdd.saveExpense')}
            </button>
            {canSaveForLater && <SaveForLaterButton saving={scan.savingDraft} onClick={saveForLater} className="mt-1" />}
          </div>
          </div>
        </div>

        {picker === 'payment' && (
          <PickerOverlay title={t('expenseForm.choosePayment')} onClose={() => setPicker(null)}>
            <PaymentPicker
              paymentType={paymentType}
              installments={installments}
              onChange={next => { setPaymentType(next.paymentType); setInstallments(next.installments); scan.touch('payment'); }}
            />
          </PickerOverlay>
        )}
        {picker === 'start' && (
          <PickerOverlay title={t('personalAdd.chooseStart')} onClose={() => setPicker(null)}>
            <StartMonthPicker
              year={startYear}
              month={startMonth}
              onChange={(y, m) => { setStartYear(y); setStartMonth(m); }}
            />
          </PickerOverlay>
        )}
      </DialogContent>
    </Dialog>
  );
}
