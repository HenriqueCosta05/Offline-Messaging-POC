import { describe, expect, it } from 'vitest';

import { createTranslator } from './translator';

describe('createTranslator', () => {
  const t = createTranslator({ hello: 'Olá' });

  it('returns the message for a known key', () => {
    expect(t('hello')).toBe('Olá');
  });

  it('echoes an unknown key', () => {
    expect(t('missing')).toBe('missing');
  });
});
