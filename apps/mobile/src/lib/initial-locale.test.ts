import { describe, expect, it } from 'vitest';

import { resolveInitialLocale } from '@/lib/initial-locale';

const store = (saved: 'es' | null) => ({ load: async () => saved, save: async () => {} });

describe('resolveInitialLocale', () => {
  it('prefers the saved choice', async () => {
    expect(await resolveInitialLocale(store('es'), () => ['pt-BR'])).toBe('es');
  });

  it('falls back to the device languages, then English', async () => {
    expect(await resolveInitialLocale(store(null), () => ['fr-FR', 'pt-PT'])).toBe('pt-BR');
    expect(await resolveInitialLocale(store(null), () => ['fr-FR'])).toBe('en');
  });
});
