import { AVATAR_COLORS } from '../tokens/colors';

/** Up to two initials from the first and last word; '?' when the name is blank. */
export const initials = (name: string): string => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = Array.from(words[0])[0];
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : '';
  return `${first}${last}`.toUpperCase();
};

const hash = (id: string) => Array.from(id).reduce((acc, char) => (acc * 31 + char.codePointAt(0)!) >>> 0, 7);

export const avatarColor = (id: string): string => AVATAR_COLORS[hash(id) % AVATAR_COLORS.length];
