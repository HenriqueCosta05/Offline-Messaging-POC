// Separate entry: importing it pulls matrix-js-sdk and its WebAssembly crypto, so only `.web.ts` files may.
export { createMatrixMessaging, type MatrixMessaging, type MatrixMessagingOptions } from './create-matrix-messaging';
export { SecurityFailure } from './js-security';
