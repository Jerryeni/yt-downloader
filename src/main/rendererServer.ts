import http from 'http';
import fs from 'fs';
import path from 'path';
import { AddressInfo } from 'net';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.map': 'application/json; charset=utf-8',
};

/**
 * Serves the built renderer over loopback HTTP.
 *
 * Loading the UI with `loadFile` gives the page a `file://` URL, whose origin is
 * the opaque value `null`. YouTube's embedded player rejects that with
 * "Video player configuration error — Error 153", so the in-app video preview
 * could never play in a packaged build. Serving the exact same files over
 * `http://127.0.0.1:<port>` gives the window a real origin and the embed works.
 *
 * The listener binds 127.0.0.1 (loopback only, so it is never reachable from the
 * network) on an OS-assigned port, but the window is pointed at `localhost`:
 * YouTube's player accepts a `localhost` embedder and rejects a bare IP literal
 * with "This video is unavailable".
 */
export async function startRendererServer(rootDir: string): Promise<string> {
  const server = http.createServer((req, res) => {
    // Resolve the request to a file inside rootDir, rejecting traversal.
    const requestPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const relative = requestPath === '/' ? 'index.html' : requestPath.replace(/^\/+/, '');
    const resolved = path.resolve(rootDir, relative);

    if (resolved !== rootDir && !resolved.startsWith(rootDir + path.sep)) {
      res.writeHead(403).end('Forbidden');
      return;
    }

    fs.readFile(resolved, (err, data) => {
      if (err) {
        // Unknown paths fall back to index.html so client-side routing works.
        fs.readFile(path.join(rootDir, 'index.html'), (indexErr, indexData) => {
          if (indexErr) {
            res.writeHead(404).end('Not found');
            return;
          }
          res.writeHead(200, { 'Content-Type': MIME_TYPES['.html'] }).end(indexData);
        });
        return;
      }

      const type = MIME_TYPES[path.extname(resolved).toLowerCase()] || 'application/octet-stream';
      res.writeHead(200, {
        'Content-Type': type,
        // Assets are rebuilt with the app, so never serve a stale cached copy.
        'Cache-Control': 'no-store',
      }).end(data);
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const { port } = server.address() as AddressInfo;
  return `http://localhost:${port}`;
}
