import { describe, expect, it } from 'vitest';

import { AVATAR_COLORS, lightColors } from '../tokens/colors';
import { avatarColor, initials } from './avatar';
import { badgeLabel } from './badge';
import { bubbleCorners, groupMessages } from './bubble';
import { encryptionColor, encryptionGlyph, groupRecoveryKey } from './encryption';
import { canSend, outgoingText } from './composer';
import { tickState } from './delivery';
import { keyboardProfile } from './keyboard';
import { bannerDot, buttonColors, railColor, railTone } from './palette';

describe('initials', () => {
  it.each([['Ana Souza', 'AS'], ['ana', 'A'], ['  maria  da  silva ', 'MS'], ['', '?'], ['   ', '?'], ['éva', 'É']])('%j -> %s', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});

describe('avatarColor', () => {
  it('is deterministic and drawn from the palette', () => {
    expect(avatarColor('@ana:hs')).toBe(avatarColor('@ana:hs'));
    expect(AVATAR_COLORS).toContain(avatarColor('@bruno:hs'));
  });

  it('spreads different ids over several colours', () => {
    const colors = new Set(['a', 'b', 'c', 'd', 'e', 'f'].map(avatarColor));
    expect(colors.size).toBeGreaterThan(1);
  });
});

describe('badgeLabel', () => {
  it.each([[0, ''], [-3, ''], [NaN, ''], [1, '1'], [99, '99'], [100, '99+'], [1500, '99+'], [4.7, '4']])('%s -> %j', (count, expected) => {
    expect(badgeLabel(count)).toBe(expected);
  });
});

describe('bubbleCorners', () => {
  it('rounds every corner of a single bubble', () => {
    expect(Object.values(bubbleCorners('outgoing', 'single', 18, 4))).toEqual([18, 18, 18, 18]);
  });

  it('tightens the sender side where a bubble touches a neighbour', () => {
    expect(bubbleCorners('outgoing', 'first', 18, 4)).toMatchObject({ borderTopRightRadius: 18, borderBottomRightRadius: 4 });
    expect(bubbleCorners('outgoing', 'last', 18, 4)).toMatchObject({ borderTopRightRadius: 4, borderBottomRightRadius: 18 });
    expect(bubbleCorners('incoming', 'middle', 18, 4)).toMatchObject({ borderTopLeftRadius: 4, borderBottomLeftRadius: 4 });
  });
});

describe('groupMessages', () => {
  const at = (senderId: string, minutes: number) => ({ senderId, sentAt: minutes * 60_000 });

  it('marks positions inside one sender run', () => {
    const grouped = groupMessages([at('a', 0), at('a', 1), at('a', 2), at('b', 3)]);
    expect(grouped.map((item) => item.position)).toEqual(['first', 'middle', 'last', 'single']);
  });

  it('splits a run after the time window', () => {
    const grouped = groupMessages([at('a', 0), at('a', 30)]);
    expect(grouped.map((item) => item.position)).toEqual(['single', 'single']);
  });

  it('handles an empty list', () => {
    expect(groupMessages([])).toEqual([]);
  });
});

describe('tickState', () => {
  it('gives each status its own glyph', () => {
    const glyphs = (['pending', 'sent', 'delivered', 'failed'] as const).map((status) => tickState(status).glyph);
    expect(new Set(glyphs).size).toBe(4);
    expect(tickState('failed').tone).toBe('error');
    expect(tickState('delivered').tone).toBe('strong');
  });
});

describe('composer', () => {
  it('blocks empty, whitespace-only and disabled input', () => {
    expect(canSend('')).toBe(false);
    expect(canSend('  \n ')).toBe(false);
    expect(canSend('oi', true)).toBe(false);
    expect(canSend(' oi ')).toBe(true);
  });

  it('trims the outgoing text', () => {
    expect(outgoingText('  oi\n')).toBe('oi');
  });
});

describe('keyboardProfile', () => {
  it('maps each field kind to platform keyboards', () => {
    expect(keyboardProfile('phone')).toMatchObject({ rn: 'phone-pad', swift: 'phone-pad', compose: 'phone' });
    expect(keyboardProfile('username')).toMatchObject({ swift: 'ascii-capable', autoCapitalize: 'none', swiftCapitalize: 'never' });
    expect(keyboardProfile('search').swiftSubmit).toBe('search');
    expect(keyboardProfile('text').autoCapitalize).toBe('sentences');
    expect(keyboardProfile('url')).toMatchObject({ rn: 'url', swift: 'url', compose: 'uri', autoCapitalize: 'none' });
  });
});

describe('palette', () => {
  it('colours buttons by variant', () => {
    expect(buttonColors('primary', lightColors).container).toBe(lightColors.cta);
    expect(buttonColors('secondary', lightColors).container).toBe(lightColors.surface);
    expect(buttonColors('destructive', lightColors).content).toBe(lightColors.onError);
  });

  it('colours the banner dot by kind', () => {
    expect(bannerDot('offline', lightColors)).toBe(lightColors.error);
    expect(bannerDot('reconnecting', lightColors)).toBe(lightColors.textMuted);
    expect(bannerDot('mesh', lightColors)).toBe(lightColors.positive);
  });

  it('classes rail dashes against the current step', () => {
    expect([1, 2, 3].map((dash) => railTone(dash, 2))).toEqual(['done', 'current', 'todo']);
    expect(railColor('current', lightColors)).toBe(lightColors.text);
    expect(railColor('done', lightColors)).toBe(lightColors.textMuted);
    expect(railColor('todo', lightColors)).toBe(lightColors.surface);
  });
});

describe('encryption logic', () => {
  it('gives each state its own glyph and colour', () => {
    const kinds = ['encrypted', 'unverified', 'undecryptable'] as const;
    expect(new Set(kinds.map(encryptionGlyph)).size).toBe(3);
    expect(new Set(kinds.map((kind) => encryptionColor(kind, lightColors))).size).toBe(3);
  });

  it.each([
    ['EsTc7yQqPcoP', 'EsTc 7yQq PcoP'],
    ['EsTc 7yQq  PcoP\n', 'EsTc 7yQq PcoP'],
    ['abcde', 'abcd e'],
    ['', ''],
  ])('groups %j as %j', (raw, grouped) => {
    expect(groupRecoveryKey(raw)).toBe(grouped);
  });
});
