import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';

/**
 * Invoke `stop` when this screen loses navigation focus (tab change, push/pop, etc.).
 * Does not run when the app backgrounds while the screen stays focused (lock screen).
 */
export function useStopAudioOnBlur(stop: () => void | Promise<void>): void {
  useFocusEffect(
    useCallback(() => {
      return () => {
        void Promise.resolve(stop());
      };
    }, [stop]),
  );
}
