import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Saca un parámetro de la URL sin agregar una entrada al historial. Para los deep links que abren
 * un detalle (`?expense=`, `?recurring=`): una vez abierto, el parámetro tiene que irse. Si queda,
 * cada refetch que muestra el esqueleto remonta la lista y la fila lo vuelve a abrir.
 */
export function useDropSearchParam() {
  const [, setSearchParams] = useSearchParams();
  return useCallback((name: string) => {
    setSearchParams(prev => {
      if (!prev.has(name)) return prev;
      const next = new URLSearchParams(prev);
      next.delete(name);
      return next;
    }, { replace: true });
  }, [setSearchParams]);
}
