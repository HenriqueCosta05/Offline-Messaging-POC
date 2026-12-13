import { describe, expect, it } from 'vitest';

import { parseServerOrigin } from './server-url';

describe('parseServerOrigin', () => {
  it.each([
    ['matrix.org', 'https://matrix.org', 'matrix.org'],
    ['  Matrix.org/ ', 'https://matrix.org', 'matrix.org'],
    ['https://hs.example.com/some/path?x=1', 'https://hs.example.com', 'hs.example.com'],
    ['http://192.168.0.10:8008', 'http://192.168.0.10:8008', '192.168.0.10:8008'],
    ['http://localhost:8008', 'http://localhost:8008', 'localhost:8008'],
    ['http://pc.local:8008', 'http://pc.local:8008', 'pc.local:8008'],
    ['http://172.20.1.1', 'http://172.20.1.1', '172.20.1.1'],
  ])('accepts %j', (input, origin, name) => {
    expect(parseServerOrigin(input)).toEqual({ origin, name });
  });

  it.each(['', '   ', 'not a url', 'http://matrix.org', 'ftp://hs.example.com', 'intranet', 'http://172.32.0.1', 'https://'])(
    'rejects %j',
    (input) => {
      expect(() => parseServerOrigin(input)).toThrowError(expect.objectContaining({ code: 'invalid_server' }));
    },
  );
});
