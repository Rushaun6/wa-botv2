'use strict';

// Tiny pairing panel + health check. No extra dependencies.
//   GET  /               the panel page
//   GET  /health         plain "ok" for Railway health checks
//   GET  /api/status     bot state
//   POST /api/pair       { phone }    -> pair code
//   POST /api/import     { session }  -> import a session ID
//   POST /api/reconnect               -> reconnect now
// If PANEL_PASSWORD is set, every /api call needs it (header x-panel-password).

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { config, log } = require('./config');

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();

function authorized(req) {
  if (!config.panelPassword) return true;
  const given = req.headers['x-panel-password'] || '';
  return crypto.timingSafeEqual(sha(given), sha(config.panelPassword));
}

function send(res, status, body, type) {
  const isJson = typeof body === 'object';
  res.writeHead(status, {
    'Content-Type': type || (isJson ? 'application/json' : 'text/plain; charset=utf-8'),
    'Cache-Control': 'no-store',
  });
  res.end(isJson ? JSON.stringify(body) : body);
}

function readJson(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('Request too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (_) { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function startWeb(bot) {
  const page = fs.readFileSync(path.join(__dirname, 'panel.html'), 'utf8').replace(/__BOT_NAME__/g, config.botName);

  if (!config.panelPassword) {
    log.warn('PANEL_PASSWORD is not set: anyone with the panel link can use it. Set one in your Railway variables.');
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = (req.url || '/').split('?')[0];

      if (req.method === 'GET' && (url === '/' || url === '/index.html')) return send(res, 200, page, 'text/html; charset=utf-8');
      if (req.method === 'GET' && url === '/health') return send(res, 200, 'ok');

      if (url.startsWith('/api/')) {
        if (!authorized(req)) {
          await new Promise((r) => setTimeout(r, 600));
          return send(res, 401, { error: 'Wrong or missing password', needsPassword: true });
        }

        if (req.method === 'GET' && url === '/api/status') {
          return send(res, 200, { ...bot.status(), needsPassword: !!config.panelPassword });
        }
        if (req.method === 'POST' && url === '/api/pair') {
          const { phone } = await readJson(req);
          const code = await bot.requestPairing(phone);
          return send(res, 200, { code: code.match(/.{1,4}/g).join('-') });
        }
        if (req.method === 'POST' && url === '/api/import') {
          const { session } = await readJson(req);
          const files = await bot.importSession(session);
          return send(res, 200, { ok: true, files });
        }
        if (req.method === 'POST' && url === '/api/reconnect') {
          await bot.reconnect();
          return send(res, 200, { ok: true });
        }
      }

      return send(res, 404, { error: 'Not found' });
    } catch (e) {
      return send(res, 400, { error: e.message || 'Request failed' });
    }
  });

  server.listen(config.port, '0.0.0.0', () => log.info('Panel listening on port ' + config.port));
  return server;
}

module.exports = { startWeb };
