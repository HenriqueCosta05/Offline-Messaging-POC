// Separate entry: importing it pulls @unomed/react-native-matrix-sdk (a native module), so only `.native.ts` files may.
export { createNativeMessaging, type AppLifecycle, type NativeMessagingBundle, type NativeMessagingDeps } from './create-native-messaging';
export { openNativeClient } from './real-client';
export { NativeStorage, type StorageDeps } from './storage';
