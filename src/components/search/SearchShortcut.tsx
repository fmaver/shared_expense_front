import { cn } from '@/lib/utils';

const IS_APPLE = /mac|iphone|ipad/i.test(navigator.platform);

/** El atajo de la búsqueda como lo escribe el teclado de cada uno: ⌘K en Apple, Ctrl K en el resto. */
export function SearchShortcut({ className }: { className?: string }) {
  return <kbd className={cn('whitespace-nowrap', className)}>{IS_APPLE ? '⌘K' : 'Ctrl K'}</kbd>;
}
