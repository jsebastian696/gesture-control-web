import { useCallback, useEffect, useRef, useState } from 'react';
import { GestureControlError, startGestureControl, type GestureControl, type GestureControlErrorCode, type GestureControlOptions } from './cursor';

export interface UseGestureControlResult {
  start: () => Promise<void>;
  stop: () => void;
  toggle: () => Promise<void>;
  active: boolean;
  loading: boolean;
  error: GestureControlErrorCode | null;
}

/** React hook: `const { toggle, active } = useGestureControl();` */
export function useGestureControl(options: GestureControlOptions = {}): UseGestureControlResult {
  const ref = useRef<GestureControl | null>(null);
  const optsRef = useRef(options);
  optsRef.current = options;
  const [active, setActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<GestureControlErrorCode | null>(null);

  useEffect(() => {
    const onStop = () => setActive(false);
    window.addEventListener('gesture-control-stop', onStop);
    return () => {
      window.removeEventListener('gesture-control-stop', onStop);
      ref.current?.stop();
    };
  }, []);

  const start = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      ref.current = await startGestureControl(optsRef.current);
      setActive(true);
    } catch (e) {
      setError(e instanceof GestureControlError ? e.code : 'unknown');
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
