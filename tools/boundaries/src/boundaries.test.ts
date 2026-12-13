import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../..', import.meta.url).pathname;
const TIMEOUT_MS = 60_000;

async function firstError(cwd: string, filePath: string, code: string) {
  const [result] = await new ESLint({ cwd }).lintText(code, { filePath: `${cwd}/${filePath}` });
  return result?.messages.find((message) => message.ruleId === '@nx/enforce-module-boundaries')?.message;
}

const rejected = (file: string, code: string, cwd = ROOT) => firstError(cwd, file, code);

describe('module boundaries (fixtures that must be rejected)', () => {
  it('domain cannot import an adapter', async () => {
    expect(await rejected('packages/messaging-domain/src/x.ts', "import '@offline/matrix-adapter';")).toMatch(/Circular|type:domain/);
  }, TIMEOUT_MS);

  it('domain cannot import react or the Matrix SDK', async () => {
    expect(await rejected('packages/messaging-domain/src/x.ts', "import 'react';")).toMatch(/not allowed to import "react"/);
    expect(await rejected('packages/messaging-domain/src/x.ts', "import '@unomed/react-native-matrix-sdk';")).toMatch(/not allowed/);
  }, TIMEOUT_MS);

  it('i18n depends on nothing', async () => {
    expect(await rejected('packages/i18n/src/x.ts', "import '@offline/messaging-domain';")).toMatch(/type:i18n/);
  }, TIMEOUT_MS);

  it('adapter, state and ui cannot reach sideways', async () => {
    expect(await rejected('packages/matrix-adapter/src/x.ts', "import '@offline/state';")).toMatch(/type:adapter/);
    expect(await rejected('packages/state/src/x.ts', "import '@offline/ui';")).toMatch(/type:state/);
    expect(await rejected('packages/ui/src/x.ts', "import '@offline/state';")).toMatch(/type:ui/);
  }, TIMEOUT_MS);

  it('apps cannot import other apps nor deep-import a package', async () => {
    const mobile = `${ROOT}apps/mobile`;
    expect(await rejected('src/x.ts', "import '../../../desktop/src/index';", mobile)).toBeDefined();
    expect(await rejected('src/x.ts', "import '../../../../packages/messaging-domain/src/onboarding';", mobile)).toBeDefined();
  }, TIMEOUT_MS);

  it('allowed edges stay allowed', async () => {
    expect(await rejected('packages/matrix-adapter/src/x.ts', "import '@offline/messaging-domain';")).toBeUndefined();
    expect(await rejected('packages/ui/src/x.ts', "import '@offline/i18n';")).toBeUndefined();
  }, TIMEOUT_MS);
});
