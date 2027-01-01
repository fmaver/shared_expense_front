import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatCurrency, formatDayMonth } from '@/utils/format';
import { purchaseTotal } from '@/utils/duplicate';
import type { SimilarExpense } from '@/types/expense';

interface SimilarExpenseDialogProps {
  /** El más parecido, o `undefined` si no hay nada que avisar. */
  similar?: SimilarExpense;
  /** El grupo donde se está cargando: si el parecido está en otro, se dice en cuál. */
  groupId: number;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

/** "Ya hay un gasto parecido": avisa antes de guardar, y deja seguir igual. */
export function SimilarExpenseDialog({ similar, groupId, onCancel, onConfirm }: SimilarExpenseDialogProps) {
  const { t } = useTranslation();
  const monthsShort = t('monthsShort', { returnObjects: true }) as string[];
  const elsewhere = similar?.groupId != null && similar.groupId !== groupId;
  const lead = !elsewhere
    ? t('expenses.duplicateDesc')
    : similar.isPersonal
      ? t('expenses.duplicateInPersonal')
      : t('expenses.duplicateInGroup', { group: similar.groupName });

  return (
    <Dialog open={similar !== undefined} onOpenChange={isOpen => { if (!isOpen) onCancel(); }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>{t('expenses.duplicateTitle')}</DialogTitle></DialogHeader>
        <div className="text-sm space-y-1 text-muted-foreground">
          <p>{lead}</p>
          {similar && (
            <div className="mt-2 bg-muted rounded-lg p-3 text-foreground space-y-0.5">
              <p className="font-medium">{similar.description}</p>
              <p className="text-xs text-muted-foreground">
                {formatCurrency(purchaseTotal(similar), similar.currency)} · {formatDayMonth(similar.date, monthsShort)}
              </p>
            </div>
          )}
          <p className="mt-2">{t('expenses.addAnywayQuestion')}</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>{t('expenses.cancel')}</Button>
          <Button className="bg-brand hover:bg-brand/90 text-primary-foreground" onClick={onConfirm}>
            {t('expenses.addAnyway')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
