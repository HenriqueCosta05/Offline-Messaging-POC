/** Router params are a string, a list when repeated, or missing; a conversation id needs exactly one. */
export function singleParam(value: string | string[] | undefined): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  return first ? first : null;
}
