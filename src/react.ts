import { useCallback, useEffect, useRef, useState } from 'react';
import { GestureCursorError, startGestureCursor, type GestureCursor, type GestureCursorErrorCode, type GestureCursorOptions } from './cursor';

export interface UseGestureCursorResult {
  start: () => Promise<void>;
  stop: () => void;
  toggle: () => Promise<void>;
  active: boolean;
  loading: boolean;
  error: GestureCursorErrorCode | null;
}

/** React hook: `const { toggle, active } = useGestureCursor();` */
export function useGestureCursor(options: GestureCursorOptions = {}): UseGestureCursorResult {
  const ref = useRef<GestureCursor | null>(null);
  const optsRef = useRef(options);
  optsRef.current = options;
  const [active, setActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<GestureCursorErrorCode | null>(null);

  useEffect(() => {
    const onStop = () => setActive(false);
    window.addEventListener('gesture-cursor-stop', onStop);
    return () => {
      window.removeEventListener('gesture-cursor-stop', onStop);
      ref.current?.stop();
    };
  }, []);

  const start = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      ref.current = await startGestureCursor(optsRef.current);
      setActive(true);
    } catch (e) {
      setError(e instanceof GestureCursorError ? e.code : 'unknown');
    } finally {
      setLoading(false);
    }
  }, []);
  const stop = useCallback(() => {
    ref.current?.stop();
    ref.current = null;
    setActive(false);
  }, []);
  const toggle = useCallback(() => (ref.current?.running ? Promise.resolve(stop()) : start()), [start, stop]);

  return { start, stop, toggle, active, loading, error };
}
