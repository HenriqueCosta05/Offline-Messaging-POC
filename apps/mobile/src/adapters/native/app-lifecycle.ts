import { AppState } from 'react-native';

import type { AppLifecycle } from '@offline/matrix-adapter/native';

/** Foreground means active; inactive (iOS app switcher) and background stop sync. */
export const appLifecycle: AppLifecycle = {
  onActiveChange: (listener) => {
    const subscription = AppState.addEventListener('change', (state) => listener(state === 'active'));
    return () => subscription.remove();
  },
};
