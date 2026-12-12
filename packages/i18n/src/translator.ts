export type Translator = (key: string) => string;

/** Looks keys up in `messages`; an unknown key comes back as itself so gaps stay visible. */
export const createTranslator =
  (messages: Readonly<Record<string, string>>): Translator =>
  (key) =>
    messages[key] ?? key;
