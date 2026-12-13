import type { ColorTokens } from '../tokens/colors';

export type EncryptionKind = 'encrypted' | 'unverified' | 'undecryptable';

const GLYPHS: Record<EncryptionKind, string> = { encrypted: '✓', unverified: '!', undecryptable: '×' };

/** The glyph repeats the colour, so the state never depends on colour alone. */
export const encryptionGlyph = (kind: EncryptionKind): string => GLYPHS[kind];

export const encryptionColor = (kind: EncryptionKind, colors: ColorTokens): string => {
  const byKind: Record<EncryptionKind, string> = { encrypted: colors.positive, unverified: colors.textMuted, undecryptable: colors.error };
  return byKind[kind];
};

const KEY_GROUP = 4;

/** Shows a recovery key in groups of four so it is easy to read and copy by eye. */
export function groupRecoveryKey(key: string): string {
  const compact = key.replace(/\s+/g, '');
  return compact.replace(new RegExp(`(.{${KEY_GROUP}})(?=.)`, 'g'), '$1 ');
}
