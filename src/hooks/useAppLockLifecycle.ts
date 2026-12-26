import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useInfoStackStore } from '../store/useInfoStackStore';

export function useAppLockLifecycle(): void {
  const appLockEnabled = useInfoStackStore(
    state => state.settings.appLockEnabled,
  );
  const pinHash = useInfoStackStore(state => state.settings.pinHash);
  const autoLockSeconds = useInfoStackStore(
    state => state.settings.autoLockSeconds,
  );
  const setLocked = useInfoStackStore(state => state.setLocked);

  const backgroundAtRef = useRef<number | null>(null);
  const stateRef = useRef<string>(AppState.currentState ?? 'active');

  useEffect(() => {
    const sub = AppState.addEventListener('change', nextState => {
      const prev = stateRef.current;
      stateRef.current = nextState;

      if (!appLockEnabled || !pinHash) {
        backgroundAtRef.current = null;
        return;
      }

      if (
        (prev === 'active' && nextState === 'background') ||
        (prev === 'active' && nextState === 'inactive')
      ) {
        if (backgroundAtRef.current === null) {
          backgroundAtRef.current = Date.now();
        }
      }

      if (nextState === 'active' && backgroundAtRef.current !== null) {
        const elapsedMs = Date.now() - backgroundAtRef.current;
        backgroundAtRef.current = null;
        if (elapsedMs >= autoLockSeconds * 1000) {
          setLocked(true);
        }
      }
    });

    return () => sub.remove();
  }, [appLockEnabled, pinHash, autoLockSeconds, setLocked]);
}
