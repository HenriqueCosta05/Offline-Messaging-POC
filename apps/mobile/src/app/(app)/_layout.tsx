import { Stack } from 'expo-router';

// A deep link straight into a chat still gets the list underneath, so Back works.
export const unstable_settings = { initialRouteName: 'index' };

export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="chat/[id]" options={{ headerShown: true }} />
      <Stack.Screen name="settings" options={{ headerShown: true }} />
      <Stack.Screen name="security" options={{ headerShown: true }} />
    </Stack>
  );
}
