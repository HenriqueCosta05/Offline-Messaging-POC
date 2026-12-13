import { describe, expect, it } from 'vitest';

import cases from '../../../docs/fixtures/identity-cases.json';
import {
  initialPermissions,
  localpartOf,
  normalizePhone,
  STEP_COUNT,
  stepNumber,
  validateUsername,
} from './onboarding';

describe('identity rules (shared with the bridge)', () => {
  it.each(cases.phone.valid)('normalizes phone %j', (raw, expected) => {
    expect(normalizePhone(raw)).toBe(expected);
  });
  it.each(cases.phone.invalid)('rejects phone %j', (raw) => {
    expect(normalizePhone(raw)).toBeNull();
  });
  it.each(cases.username.valid)('accepts username %j', (raw, expected) => {
    expect(validateUsername(raw)).toBe(expected);
  });
  it.each(cases.username.invalid)('rejects username %j', (raw) => {
    expect(validateUsername(raw)).toBeNull();
  });
});

describe('helpers', () => {
  it('extracts the name before the server part of a user id', () => {
    expect(localpartOf('@marina.costa:hq.local:8448')).toBe('marina.costa');
  });
  it('starts every permission undetermined', () => {
    expect(Object.values(initialPermissions())).toEqual(['undetermined', 'undetermined', 'undetermined', 'undetermined']);
  });
  it('numbers every step within the rail', () => {
    expect(stepNumber('welcome')).toBe(1);
    expect(stepNumber('username')).toBe(stepNumber('phone'));
    expect(stepNumber('done')).toBe(STEP_COUNT);
  });
});
