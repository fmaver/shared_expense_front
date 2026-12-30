import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useIsland } from '@/contexts/IslandContext';
import { useFabActions } from '@/contexts/FabActionsContext';
import { PersonalAddMatrix, type PersonalEntryKind } from './PersonalAddMatrix';
import { PersonalExpenseSheet } from './PersonalExpenseSheet';
import { PersonalIncomeSheet } from './PersonalIncomeSheet';
import { useScanPicker } from '@/components/expenses/ScanPicker';
import { readClipboardImage } from '@/utils/clipboardImage';
import type {
  CategoryWithEmoji, ExpenseResponse, IncomeInstanceResponse, PersonalLedgerResponse,
} from '@/types/expense';

interface PersonalAddLauncherProps {
  ledger: PersonalLedgerResponse | null;
  year: number;
  month: number;
  categories: CategoryWithEmoji[];
  refetch: () => void;
}

/**
 * El alta de tu plata: el panel de dos opciones y las dos hojas que salen de él.
 *
 * Vive acá y no en cada pantalla porque el "+" flotante está en otro árbol del DOM: el launcher
 * registra sus aperturas en el contexto del FAB y así la barra flotante y los botones de
 * escritorio abren exactamente lo mismo. Lo montan el home personal y las pantallas de sección.
 */
export function PersonalAddLauncher({ ledger, year, month, categories, refetch }: PersonalAddLauncherProps) {
  const { t } = useTranslation();
  const island = useIsland();
  const { registerPersonalActions } = useFabActions();

  const [matrixOpen, setMatrixOpen] = useState(false);
  const [expenseKind, setExpenseKind] = useState<'expense' | 'fixed' | null>(null);
  /* La foto elegida en "Escanear ticket": la hoja del gasto abre leyéndola (V6.6). */
  const [scanFile, setScanFile] = useState<File | null>(null);
  const openScan = useCallback((file: File) => {
    setMatrixOpen(false);
    setScanFile(file);
    setExpenseKind('expense');
  }, []);
  const scanPicker = useScanPicker(openScan);
  const [incomeKind, setIncomeKind] = useState<'extra' | 'salary' | null>(null);

  /* Lo que se está duplicando: su hoja abre completa con estos datos. */
  const [expenseCopy, setExpenseCopy] = useState<ExpenseResponse | null>(null);
  const [incomeCopy, setIncomeCopy] = useState<IncomeInstanceResponse | null>(null);

  const duplicateExpense = useCallback((expense: ExpenseResponse) => {
    setScanFile(null);
    setExpenseCopy(expense);
    setExpenseKind('expense');
  }, []);
  const duplicateIncome = useCallback((income: IncomeInstanceResponse) => {
    setIncomeCopy(income);
    setIncomeKind('extra');
  }, []);

  const openMatrix = useCallback(() => {
    setExpenseCopy(null);
    setIncomeCopy(null);
    setExpenseKind(null);
    setScanFile(null);
    setIncomeKind(null);
    setMatrixOpen(true);
  }, []);

  const { pickAny, pickCamera } = scanPicker;
  const pick = useCallback((kind: PersonalEntryKind) => {
    // Escanear abre el selector desde este mismo toque: iOS no lo abre después.
    if (kind === 'scan') { pickAny(); return; }
    // Pegar también lee el portapapeles en este toque, antes de cualquier espera (iOS).
    if (kind === 'paste') {
      readClipboardImage().then(file => {
        if (file) openScan(file);
        else toast(t('paste.empty'));
      });
      return;
    }
    setMatrixOpen(false);
    setScanFile(null);
    if (kind === 'expense' || kind === 'fixed') setExpenseKind(kind);
    else setIncomeKind(kind);
  }, [pickAny, openScan, t]);

  useEffect(() => {
    registerPersonalActions({
      openMatrix, pick, duplicateExpense, duplicateIncome, scanWithCamera: pickCamera,
    });
    return () => registerPersonalActions(null);
  }, [registerPersonalActions, openMatrix, pick, duplicateExpense, duplicateIncome, pickCamera]);

  const handleSaved = () => {
    refetch();
    island.success();
  };

  /* "Cambiar" cierra la hoja y devuelve a la matriz, sin perder de vista dónde estás. */
  const backToMatrix = openMatrix;

  return (
    <>
      {scanPicker.inputs}
      <PersonalAddMatrix
        open={matrixOpen}
        onOpenChange={setMatrixOpen}
        onPick={pick}
      />

      {expenseKind && (
        <PersonalExpenseSheet
          open
          onOpenChange={open => { if (!open) { setExpenseKind(null); setExpenseCopy(null); setScanFile(null); } }}
          initialKind={expenseKind}
          duplicateFrom={expenseCopy}
          scanFile={scanFile}
          year={year}
          month={month}
          categories={categories}
          existingRecurring={ledger?.recurringPersonalExpenses ?? []}
          onBack={backToMatrix}
          onSaved={handleSaved}
        />
      )}

      {incomeKind && (
        <PersonalIncomeSheet
          open
          onOpenChange={open => { if (!open) { setIncomeKind(null); setIncomeCopy(null); } }}
          initialKind={incomeKind}
          duplicateFrom={incomeCopy}
          year={year}
          month={month}
          existingIncomes={ledger?.incomes ?? []}
          currentBalance={ledger?.currentBalance ?? 0}
          onBack={backToMatrix}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}
