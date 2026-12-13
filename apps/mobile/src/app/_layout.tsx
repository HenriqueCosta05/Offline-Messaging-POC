import { ThemeProvider } from '@offline/ui';
import { OnboardingFlow } from '@offline/messaging-domain';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { createAuthServices, readAuthConfig } from '@/adapters/create-auth';
import { createMessagingServices } from '@/adapters/create-messaging';
import { deviceLanguageTags } from '@/adapters/locale/device-locale';
import { createLocaleStore } from '@/adapters/locale/create-locale-store';
import { AppFrame } from '@/components/app-frame';
import { AccountState } from '@/lib/account-state';
import { LocaleProvider } from '@/lib/locale-provider';
import { OnboardingProvider } from '@/state/onboarding-provider';
import { useOnboarding } from '@/state/use-onboarding';

SplashScreen.preventAutoHideAsync();

// Composition root: the only place that picks concrete adapters for the ports.
const createFlow = () => {
  const config = readAuthConfig();
  return new OnboardingFlow(createAuthServices(config), config.defaultServer);
};

function SystemTheme({ children }: { children: ReactNode }) {
  return <ThemeProvider scheme={useColorScheme() === 'dark' ? 'dark' : 'light'}>{children}</ThemeProvider>;
}

function AppStack() {
  const { step } = useOnboarding();
  useEffect(() => {
    if (step !== 'booting') SplashScreen.hideAsync();
  }, [step]);
  if (step === 'booting') return null;
  const done = step === 'done';
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!done}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={done}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

function SignedInState({ children }: { children: ReactNode }) {
  const { userId } = useOnboarding();
  return (
    <AccountState userId={userId} create={createMessagingServices}>
      {children}
    </AccountState>
  );
}

export default function RootLayout() {
  const [flow] = useState(createFlow);
  const [localeStore] = useState(() => createLocaleStore(Platform.OS));
  return (
    <LocaleProvider store={localeStore} deviceTags={deviceLanguageTags}>
      <SystemTheme>
        <OnboardingProvider flow={flow}>
          <SignedInState>
            <AppFrame>
              <AppStack />
            </AppFrame>
          </SignedInState>
        </OnboardingProvider>
      </SystemTheme>
    </LocaleProvider>
  );
}
