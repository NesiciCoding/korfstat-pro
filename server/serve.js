// Production entry point.
// The existing Express app (server/index.js) registers all API routes and a
// catch-all that always sends dist/index.html. This wrapper installs the
// static-file and API-404 behaviour before that catch-all can send a page:
// - unknown /api routes return JSON 404
// - missing assets / files return 404 instead of index.html
// - existing files in dist/ are served
// - HTML page routes (including /ticker and /overlay) get dist/index.html
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, '..', 'dist');
const indexFile = path.join(distDir, 'index.html');

const defaultSendFile = express.response.sendFile;

express.response.sendFile = function (filePath, options, callback) {
  if (typeof filePath !== 'string' || path.resolve(filePath) !== indexFile) {
    return defaultSendFile.call(this, filePath, options, callback);
  }

  const req = this.req;
  const isApi = req.path === '/api' || req.path.startsWith('/api/');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    this.status(404).json({ error: 'Not found' });
    return this;
  }
  if (
    isApi ||
    req.path.startsWith('/uploads/') ||
    req.path.startsWith('/socket.io') ||
    req.path === '/health'
  ) {
    this.status(404).json({ error: 'Not found' });
    return this;
  }

  // Serve an existing file from dist/ (assets, favicon, manifest, icons, etc.)
  let requested;
  try {
    requested = path.resolve(distDir, '.' + decodeURIComponent(req.path));
  } catch {
    this.status(400).json({ error: 'Bad request' });
    return this;
  }
  if (
    requested.startsWith(distDir + path.sep) &&
    fs.existsSync(requested) &&
    fs.statSync(requested).isFile()
  ) {
    return defaultSendFile.call(this, requested, options, callback);
  }

  // Missing asset/file requests must not fall back to index.html.
  if (req.path.startsWith('/assets/') || path.extname(req.path) !== '') {
    this.status(404).json({ error: 'Not found' });
    return this;
  }

  if (!req.accepts('html')) {
    this.status(404).type('text/plain').send('Not found');
    return this;
  }
  if (!fs.existsSync(indexFile)) {
    this.status(503).json({ error: 'Frontend build not found. Run npm run build first.' });
    return this;
  }
  return defaultSendFile.call(this, indexFile, options, callback);
};

await import('./index.js');
