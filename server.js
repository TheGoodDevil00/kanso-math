'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const ROOT = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const PUBLIC_FILES = new Set([
  '/index.html',
  '/styles.css',
  '/app.js',
  '/tips.js',
  '/icon.svg',
  '/manifest.webmanifest',
  '/sw.js'
]);

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const reqPath = urlPath === '/' ? '/index.html' : urlPath;

  if (!PUBLIC_FILES.has(reqPath)) {
    // Fallback to index.html for root-like routes, 404 for missing assets
    if (path.extname(reqPath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
  }

  const targetFile = PUBLIC_FILES.has(reqPath) ? reqPath.slice(1) : 'index.html';
  const fullPath = path.join(ROOT, targetFile);
  const ext = path.extname(targetFile);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal server error');
      return;
    }
    const cacheHeader = targetFile === 'sw.js' || targetFile === 'index.html'
      ? 'no-cache'
      : 'public, max-age=3600';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': cacheHeader,
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(data);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Kanso listening on http://localhost:${PORT}`);
});
