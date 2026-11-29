import { useEffect, useRef } from 'react';

// Relance `refresh` toutes les `intervalMs` tant que la page est visible,
// et immédiatement quand l'utilisateur revient sur l'application.
export function useAutoRefresh(refresh: () => void | Promise<void>, intervalMs = 15000) {
  const ref = useRef(refresh);
  ref.current = refresh;

  useEffect(() => {
    const run = () => {
      if (document.visibilityState === 'visible') void ref.current();
    };
    const timer = setInterval(run, intervalMs);
    document.addEventListener('visibilitychange', run);
    window.addEventListener('focus', run);
    window.addEventListener('online', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
      window.removeEventListener('focus', run);
      window.removeEventListener('online', run);
    };
  }, [intervalMs]);
}
