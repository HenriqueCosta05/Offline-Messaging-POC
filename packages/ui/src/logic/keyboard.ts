export type FieldKind = 'text' | 'phone' | 'username' | 'search' | 'url';

export type KeyboardProfile = {
  rn: 'default' | 'phone-pad' | 'web-search' | 'url';
  swift: 'default' | 'phone-pad' | 'ascii-capable' | 'web-search' | 'url';
  compose: 'text' | 'phone' | 'ascii' | 'uri';
  composeIme: 'done' | 'search' | 'default';
  swiftContent: 'telephoneNumber' | 'username' | null;
  swiftSubmit: 'continue' | 'search' | 'return';
  autoCapitalize: 'none' | 'sentences';
  swiftCapitalize: 'never' | 'sentences';
};

const PROFILES: Record<FieldKind, KeyboardProfile> = {
  text: { rn: 'default', swift: 'default', compose: 'text', composeIme: 'default', swiftContent: null, swiftSubmit: 'return', autoCapitalize: 'sentences', swiftCapitalize: 'sentences' },
  phone: { rn: 'phone-pad', swift: 'phone-pad', compose: 'phone', composeIme: 'done', swiftContent: 'telephoneNumber', swiftSubmit: 'continue', autoCapitalize: 'none', swiftCapitalize: 'never' },
  username: { rn: 'default', swift: 'ascii-capable', compose: 'ascii', composeIme: 'done', swiftContent: 'username', swiftSubmit: 'continue', autoCapitalize: 'none', swiftCapitalize: 'never' },
  url: { rn: 'url', swift: 'url', compose: 'uri', composeIme: 'done', swiftContent: null, swiftSubmit: 'continue', autoCapitalize: 'none', swiftCapitalize: 'never' },
  search: { rn: 'web-search', swift: 'web-search', compose: 'text', composeIme: 'search', swiftContent: null, swiftSubmit: 'search', autoCapitalize: 'none', swiftCapitalize: 'never' },
};

export const keyboardProfile = (kind: FieldKind): KeyboardProfile => PROFILES[kind];
