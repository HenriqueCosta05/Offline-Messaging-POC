// Static server for the web export: clean URLs, [param] pages and an index.html fallback. No dependencies.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };

/** Files to try for a URL path, most specific first; the last one is the SPA fallback. */
export function candidates(urlPath) {
  const path = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '').replace(/\/+$/, '');
  const parent = path.slice(0, path.lastIndexOf('/'));
  return [path, `${path}.html`, `${path}/index.html`, `${parent}/[id].html`, '/index.html'];
}

const isFile = (file) => existsSync(file) && statSync(file).isFile();

export function resolveFile(root, urlPath) {
  const found = candidates(urlPath).map((c) => join(root, c)).find(isFile);
  return found && found.startsWith(root) ? found : null;
}

export function serve(root, port) {
  return createServer((req, res) => {
    const file = resolveFile(root, new URL(req.url ?? '/', 'http://localhost').pathname);
    if (!file) return void res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  }).listen(port, () => console.log(`serving ${root} on http://localhost:${port}`));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) serve(resolve(process.argv[2] ?? 'dist'), Number(process.argv[3] ?? 8082));
