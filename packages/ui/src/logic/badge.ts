const MAX_COUNT = 99;

/** Empty string means "show nothing". */
export const badgeLabel = (count: number): string => {
  if (!Number.isFinite(count) || count <= 0) return '';
  return count > MAX_COUNT ? `${MAX_COUNT}+` : String(Math.floor(count));
};
