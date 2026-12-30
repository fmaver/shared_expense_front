import React from 'react';
import { cn } from '@/lib/utils';

/**
 * Las piezas que comparten los detalles de un gasto y de un ingreso: la cifra del bloque oscuro,
 * la fila de dato y los botones del pie.
 */

/**
 * Fila de dato dentro de la tarjeta de datos: etiqueta a la izquierda, valor firme a la
 * derecha (ADDENDUM-violeta.md §6). Nunca pares label-valor en prosa.
 */
export function Cell({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line-soft py-[11px] last:border-b-0">
      <p className="shrink-0 text-[12px] font-medium text-muted-1">{label}</p>
      <p className="min-w-0 truncate text-right text-[12.5px] font-bold tabular-nums text-foreground">{value}</p>
    </div>
  );
}

/** Caja de cifra del bloque oscuro. */
export function DarkBox({
  label, value, tone = 'neutral',
}: { label: string; value: string; tone?: 'neutral' | 'positive' | 'negative' }) {
  return (
    <div
      className={cn(
        'min-w-0 flex-1 rounded-[14px] px-3.5 py-3',
        tone === 'neutral' && 'bg-white/[0.07]',
        tone === 'positive' && 'bg-positive-on-dark/[0.14]',
        tone === 'negative' && 'bg-negative-on-dark/[0.16]',
      )}
    >
      <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-muted-on-dark">{label}</p>
      <p
        className={cn(
          'mt-1 truncate text-[21px] font-bold leading-none tracking-[-0.03em] tabular-nums',
          tone === 'neutral' && 'text-paper',
          tone === 'positive' && 'text-positive-on-dark',
          tone === 'negative' && 'text-negative-on-dark',
        )}
      >
        {value}
      </p>
    </div>
  );
}

const ACTION_TONE = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
  neutral: 'border border-line-strong bg-surface text-foreground hover:bg-surface-sunken',
  danger: 'border border-negative-wash-line bg-negative-wash text-negative hover:bg-negative-wash/70',
};

/** Un botón del pie. Todos del mismo ancho: se ponen uno al lado del otro en un `flex gap-2`. */
export function DetailAction({
  tone, onClick, disabled = false, children,
}: {
  tone: keyof typeof ACTION_TONE;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'h-11 min-w-0 flex-1 rounded-[12px] text-[13px] font-bold transition-colors',
        disabled
          ? 'cursor-default border border-transparent bg-surface-sunken text-muted-3'
          : cn('cursor-pointer', ACTION_TONE[tone]),
      )}
    >
      {children}
    </button>
  );
}
