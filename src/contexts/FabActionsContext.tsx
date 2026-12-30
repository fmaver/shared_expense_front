import React, { createContext, useContext, useState, useCallback } from 'react';
import type { ExpenseResponse, IncomeInstanceResponse } from '@/types/expense';

/**
 * El alta de tu plata, registrada por `PersonalAddLauncher`.
 *
 * El "+" flotante vive en otro árbol del DOM que las pantallas personales, así que no puede
 * abrir sus hojas directamente: el launcher publica acá cómo hacerlo.
 */
export interface PersonalAddActions {
  /** Abre "¿Qué anotamos?": Gasto, Escanear ticket e Ingreso. */
  openMatrix: () => void;
  /** Salta el panel y abre una hoja directamente, o el escaneo. */
  pick: (kind: 'expense' | 'fixed' | 'extra' | 'salary' | 'scan' | 'paste') => void;
  /** Abre el alta con los datos de un gasto o ingreso tuyo, para guardarlo otra vez. */
  duplicateExpense: (expense: ExpenseResponse) => void;
  duplicateIncome: (income: IncomeInstanceResponse) => void;
  /** Directo a la cámara: lo que hace mantener apretado el "+". Llamar desde el toque. */
  scanWithCamera: () => void;
}

interface FabActionsContextValue {
  personalActions: PersonalAddActions | null;
  registerPersonalActions: (actions: PersonalAddActions | null) => void;
}

const FabActionsContext = createContext<FabActionsContextValue | null>(null);

export function FabActionsProvider({ children }: { children: React.ReactNode }) {
  const [personalActions, setPersonalActions] = useState<PersonalAddActions | null>(null);

  const registerPersonalActions = useCallback((actions: PersonalAddActions | null) => {
    setPersonalActions(actions);
  }, []);

  return (
    <FabActionsContext.Provider value={{ personalActions, registerPersonalActions }}>
      {children}
    </FabActionsContext.Provider>
  );
}

export function useFabActions(): FabActionsContextValue {
  const ctx = useContext(FabActionsContext);
  if (!ctx) throw new Error('useFabActions must be used inside FabActionsProvider');
  return ctx;
}
