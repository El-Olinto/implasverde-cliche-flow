import { useEffect, useState } from 'react';

/**
 * Altura visível real (considera teclado virtual no mobile) via visualViewport.
 * Retorna null no desktop (>= 640px) ou quando a API não existe — use 100dvh como fallback.
 */
export function useVisualViewportHeight(): number | null {
  const [h, setH] = useState<number | null>(null);
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    const update = () => {
      setH(window.innerWidth < 640 ? Math.round(vv.height) : null);
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    window.addEventListener('orientationchange', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);
  return h;
}
