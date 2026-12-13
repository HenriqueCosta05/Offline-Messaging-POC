// Copies the Matrix crypto .wasm into public/, which Expo serves in dev and copies into dist/client on export.
import { cpSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const entry = createRequire(import.meta.url).resolve('@matrix-org/matrix-sdk-crypto-wasm');
cpSync(join(dirname(entry), 'pkg/matrix_sdk_crypto_wasm_bg.wasm'), 'public/matrix-crypto/matrix_sdk_crypto_wasm_bg.wasm');
