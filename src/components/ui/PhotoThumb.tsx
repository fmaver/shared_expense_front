import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { cn } from '@/lib/utils';

/** Cuánto agranda el toque: una captura de celular entera deja la letra chica en la pantalla. */
const ZOOM = 2.5;

/**
 * La miniatura de una captura: al tocarla se abre la foto entera, y un toque sobre la foto
 * acerca (y otro aleja) justo donde se tocó.
 *
 * El zoom es propio porque la app desactiva el del navegador (`user-scalable=no`). Agrandada, la
 * foto se recorre con el scroll normal del dedo.
 */
export function PhotoThumb({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);

  const toggleZoom = (e: React.MouseEvent) => {
    const box = image.current?.getBoundingClientRect();
    if (!box) return;
    // Con teclado no hay punto tocado: se acerca al centro de arriba, donde empieza la lectura.
    const byKeyboard = e.detail === 0;
    const x = byKeyboard ? 0.5 : (e.clientX - box.left) / box.width;
    const y = byKeyboard ? 0 : (e.clientY - box.top) / box.height;
    setZoomed(current => !current);
    if (zoomed) return;
    requestAnimationFrame(() => {
      const el = scroller.current;
      const img = image.current;
      if (!el || !img) return;
      el.scrollLeft = img.offsetLeft + x * img.offsetWidth - el.clientWidth / 2;
      el.scrollTop = img.offsetTop + y * img.offsetHeight - el.clientHeight / 2;
    });
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={next => { setOpen(next); if (next) setZoomed(false); }}>
      <DialogPrimitive.Trigger
        aria-label={t('photo.open')}
        className={cn('block shrink-0 cursor-zoom-in overflow-hidden transition-opacity hover:opacity-85', className)}
      >
        <img src={src} alt={alt} className="h-full w-full object-cover" />
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-[60] bg-black/90" />
        <DialogPrimitive.Popup data-slot="photo-viewer" className="fixed inset-0 z-[60] outline-none">
          <DialogPrimitive.Title className="sr-only">{t('photo.title')}</DialogPrimitive.Title>
          <div ref={scroller} className="flex h-full w-full overflow-auto overscroll-contain">
            <button
              type="button"
              onClick={toggleZoom}
              aria-label={t(zoomed ? 'photo.zoomOut' : 'photo.zoomIn')}
              className={cn('m-auto block shrink-0', zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in')}
            >
              <img
                ref={image}
                src={src}
                alt={alt}
                className="block max-w-none object-contain"
                /* Entera: entra en la pantalla. Acercada: el mismo tamaño, multiplicado. */
                style={{ maxWidth: `${zoomed ? ZOOM * 100 : 100}vw`, maxHeight: `${zoomed ? ZOOM * 100 : 100}dvh` }}
              />
            </button>
          </div>
          <DialogPrimitive.Close
            aria-label={t('photo.close')}
            className="absolute right-4 top-[calc(env(safe-area-inset-top)+12px)] flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
