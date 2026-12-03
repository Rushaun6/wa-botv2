// WhatsApp bot, bundled into a single file for a Railway Function (Bun).
import * as __baileys from '@whiskeysockets/baileys@6.7.18';
import { createClient as __createClient } from '@supabase/supabase-js@2.45.4';
import __fs from 'node:fs';
import __path from 'node:path';
import __http from 'node:http';
import __crypto from 'node:crypto';
import __zlib from 'node:zlib';

const __ext: any = {
  '@whiskeysockets/baileys': __baileys,
  '@supabase/supabase-js': { createClient: __createClient },
  fs: __fs, path: __path, http: __http, crypto: __crypto, zlib: __zlib,
};
const __defs: any = {};
const __cache: any = {};
function __norm(p: string) { return __path.posix.normalize(p).replace(/^\.\//, ''); }
function __load(id: string): any {
  if (__cache[id]) return __cache[id].exports;
  const def = __defs[id];
  if (!def) throw new Error('Cannot find module ' + id);
  const module: any = { exports: {} };
  __cache[id] = module;
  const dir = __path.posix.dirname(id);
  const req = (name: string) => {
    if (name.startsWith('.')) {
      let t = __norm(__path.posix.join(dir, name));
      if (!__defs[t] && __defs[t + '.js']) t += '.js';
      return __load(t);
    }
    const bare = name.replace(/^node:/, '');
    if (bare in __ext) return __ext[bare];
    throw new Error('Cannot find module ' + name);
  };
  def(module, module.exports, req, '/app/' + dir);
  return module.exports;
}

(globalThis as any).__PANEL_HTML__ = "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>__BOT_NAME__ panel</title>\n<style>\n  :root { --bg:#0f1419; --card:#18202a; --text:#e8edf2; --muted:#8b98a5; --accent:#25d366; --bad:#ff6b6b; --line:#26323f; color-scheme: dark; }\n  * { box-sizing: border-box; }\n  body { margin:0; background:var(--bg); color:var(--text); font:16px/1.5 system-ui, -apple-system, Segoe UI, Roboto, sans-serif; padding:20px 16px 40px; }\n  main { max-width:520px; margin:0 auto; }\n  h1 { font-size:22px; margin:0 0 16px; }\n  .card { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:16px; margin-bottom:14px; }\n  .row { display:flex; justify-content:space-between; align-items:center; gap:10px; margin:6px 0; }\n  .muted { color:var(--muted); font-size:14px; }\n  .badge { padding:3px 10px; border-radius:999px; font-size:13px; font-weight:600; background:#2b3744; }\n  .badge.open { background:#143d27; color:var(--accent); }\n  .badge.bad { background:#47201f; color:var(--bad); }\n  input, textarea { width:100%; background:#0f1419; color:var(--text); border:1px solid var(--line); border-radius:10px; padding:12px; font:inherit; }\n  textarea { min-height:90px; font-size:13px; word-break:break-all; }\n  button { background:var(--accent); color:#04210f; border:0; border-radius:10px; padding:12px 16px; font:inherit; font-weight:700; width:100%; margin-top:10px; cursor:pointer; }\n  button.ghost { background:#2b3744; color:var(--text); }\n  button:disabled { opacity:.5; }\n  .code { font-size:34px; letter-spacing:4px; text-align:center; font-weight:800; padding:14px 0; color:var(--accent); font-family:ui-monospace, Menlo, monospace; }\n  .msg { margin-top:10px; font-size:14px; }\n  .msg.err { color:var(--bad); }\n  h2 { font-size:16px; margin:0 0 8px; }\n  .hidden { display:none; }\n</style>\n</head>\n<body>\n<main>\n  <h1>__BOT_NAME__</h1>\n\n  <div class=\"card hidden\" id=\"login\">\n    <h2>Panel password</h2>\n    <input id=\"pw\" type=\"password\" placeholder=\"Password\" autocomplete=\"current-password\">\n    <button id=\"pwBtn\">Unlock</button>\n    <div class=\"msg err\" id=\"pwMsg\"></div>\n  </div>\n\n  <div id=\"app\" class=\"hidden\">\n    <div class=\"card\">\n      <div class=\"row\"><span>Connection</span><span class=\"badge\" id=\"state\">...</span></div>\n      <div class=\"row\"><span>Number</span><span id=\"number\" class=\"muted\">-</span></div>\n      <div class=\"row\"><span>Active in</span><span id=\"enabled\" class=\"muted\">-</span></div>\n      <button class=\"ghost\" id=\"reconnect\">Reconnect</button>\n    </div>\n\n    <div class=\"card\" id=\"pairCard\">\n      <h2>Link with a pair code</h2>\n      <div class=\"muted\">Enter the number the bot will run on, with country code and digits only.</div>\n      <input id=\"phone\" type=\"tel\" inputmode=\"numeric\" placeholder=\"18763991485\" style=\"margin-top:10px\">\n      <button id=\"pairBtn\">Get pair code</button>\n      <div id=\"codeBox\" class=\"hidden\">\n        <div class=\"code\" id=\"code\"></div>\n        <div class=\"muted\">On that phone: WhatsApp, Linked devices, Link a device, Link with phone number instead, then type the code.</div>\n      </div>\n      <div class=\"msg\" id=\"pairMsg\"></div>\n    </div>\n\n    <div class=\"card\" id=\"importCard\">\n      <h2>Use a session ID</h2>\n      <div class=\"muted\">Paste the session ID to restore a saved session. It replaces whatever session is stored now.</div>\n      <textarea id=\"session\" placeholder=\"WABOT1:...\" style=\"margin-top:10px\"></textarea>\n      <button class=\"ghost\" id=\"importBtn\">Import session</button>\n      <div class=\"msg\" id=\"importMsg\"></div>\n    </div>\n  </div>\n</main>\n\n<script>\nvar pw = sessionStorage.getItem('pw') || '';\nvar el = function (id) { return document.getElementById(id); };\n\nfunction api(path, body) {\n  return fetch(path, {\n    method: body === undefined ? 'GET' : 'POST',\n    headers: { 'Content-Type': 'application/json', 'x-panel-password': pw },\n    body: body === undefined ? undefined : JSON.stringify(body)\n  }).then(function (r) {\n    return r.json().then(function (j) {\n      if (r.status === 401) { showLogin(); throw new Error('Password required'); }\n      if (!r.ok) throw new Error(j.error || 'Request failed');\n      return j;\n    });\n  });\n}\n\nfunction showLogin() { el('login').classList.remove('hidden'); el('app').classList.add('hidden'); }\nfunction showApp() { el('login').classList.add('hidden'); el('app').classList.remove('hidden'); }\n\nvar labels = {\n  starting: 'Starting', needs_pairing: 'Needs pairing', connecting: 'Connecting', open: 'Connected',\n  reconnecting: 'Reconnecting', replaced: 'Session in use elsewhere', logged_out: 'Logged out'\n};\n\nfunction refresh() {\n  api('/api/status').then(function (s) {\n    showApp();\n    var st = el('state');\n    st.textContent = labels[s.state] || s.state;\n    st.className = 'badge ' + (s.state === 'open' ? 'open' : (s.state === 'replaced' || s.state === 'logged_out' ? 'bad' : ''));\n    el('number').textContent = s.number || '-';\n    el('enabled').textContent = s.activeGroups + ' group(s)' + (s.enabled ? ' + private chats' : '');\n    var linked = s.state === 'open';\n    el('pairCard').classList.toggle('hidden', linked);\n    el('importCard').classList.toggle('hidden', linked);\n    if (s.pairing && !linked) { el('code').textContent = s.pairing.code.replace(/(.{4})(?=.)/, '$1-'); el('codeBox').classList.remove('hidden'); }\n  }).catch(function () {});\n}\n\nel('pwBtn').onclick = function () {\n  pw = el('pw').value; sessionStorage.setItem('pw', pw); el('pwMsg').textContent = '';\n  api('/api/status').then(function () { refresh(); }).catch(function (e) { el('pwMsg').textContent = e.message; });\n};\n\nel('pairBtn').onclick = function () {\n  var b = el('pairBtn'); b.disabled = true; el('pairMsg').textContent = 'Asking WhatsApp for a code...'; el('pairMsg').className = 'msg';\n  api('/api/pair', { phone: el('phone').value }).then(function (j) {\n    el('code').textContent = j.code; el('codeBox').classList.remove('hidden'); el('pairMsg').textContent = '';\n  }).catch(function (e) { el('pairMsg').textContent = e.message; el('pairMsg').className = 'msg err'; })\n    .then(function () { b.disabled = false; });\n};\n\nel('importBtn').onclick = function () {\n  var b = el('importBtn'); b.disabled = true; el('importMsg').textContent = 'Importing...'; el('importMsg').className = 'msg';\n  api('/api/import', { session: el('session').value }).then(function (j) {\n    el('importMsg').textContent = 'Imported ' + j.files + ' files. Connecting...'; el('session').value = '';\n  }).catch(function (e) { el('importMsg').textContent = e.message; el('importMsg').className = 'msg err'; })\n    .then(function () { b.disabled = false; });\n};\n\nel('reconnect').onclick = function () { api('/api/reconnect', {}).then(refresh).catch(function () {}); };\n\nrefresh();\nsetInterval(refresh, 4000);\n</script>\n</body>\n</html>\n";

// ---- core/config.js
__defs["core/config.js"] = (module: any, exports: any, require: any, __dirname: string) => {
'use strict';

const nodePath = require('path');
try { require('dotenv').config(); } catch (_) { /* dotenv is optional on Railway */ }

const digits = (v) => String(v || '').replace(/\D/g, '');

const config = {
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  ownerNumbers: String(process.env.OWNER_NUMBER || '18763991485')
    .split(',')
    .map(digits)
    .filter(Boolean),
  defaultPrefix: process.env.PREFIX || '.',
  botName: process.env.BOT_NAME || 'WhatsApp Bot',
  sessionId: (process.env.SESSION_ID || '').trim(),
  pairNumber: digits(process.env.PAIR_NUMBER),
  panelPassword: process.env.PANEL_PASSWORD || '',
  port: Number(process.env.PORT) || 3000,
  youtubeApiKey: process.env.YOUTUBE_API_KEY || '',
  // Folder holding an older on-disk Baileys session (Railway volume). Read once, only if Supabase has no session.
  authImportDir: process.env.AUTH_IMPORT_DIR ||
    (process.env.RAILWAY_VOLUME_MOUNT_PATH ? nodePath.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, 'auth') : ''),
};

const stamp = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
const log = {
  info: (m) => console.log('[' + stamp() + '] INFO  ' + m),
  warn: (m) => console.warn('[' + stamp() + '] WARN  ' + m),
  error: (m) => console.error('[' + stamp() + '] ERROR ' + m),
};

module.exports = { config, log, digits };

};

// ---- core/session.js
__defs["core/session.js"] = (module: any, exports: any, require: any, __dirname: string) => {
'use strict';

// Session ID format:  "WABOT1:" + base64( gzip( JSON { "<auth file name>": "<file contents>" } ) )
// Dependency-free on purpose so it can be tested and reused anywhere.

const zlib = require('zlib');

const PREFIX = 'WABOT1:';

function decodeSessionId(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('Session ID is empty');
  const body = raw.startsWith(PREFIX) ? raw.slice(PREFIX.length) : raw;

  let files;
  try {
    const json = zlib.gunzipSync(Buffer.from(body, 'base64')).toString('utf8');
    files = JSON.parse(json);
  } catch (e) {
    throw new Error('Session ID is not valid (could not decode it)');
  }
  if (!files || typeof files !== 'object' || Array.isArray(files)) {
    throw new Error('Session ID is not valid (unexpected content)');
  }
  if (!files['creds.json']) throw new Error('Session ID is missing creds.json');

  const out = {};
  for (const [name, value] of Object.entries(files)) {
    out[name] = typeof value === 'string' ? value : JSON.stringify(value);
  }
  return out;
}

function encodeSessionId(filesMap) {
  const obj = filesMap instanceof Map ? Object.fromEntries(filesMap) : filesMap;
  return PREFIX + zlib.gzipSync(Buffer.from(JSON.stringify(obj), 'utf8')).toString('base64');
}

module.exports = { decodeSessionId, encodeSessionId, PREFIX };

};

// ---- core/baileys.js
__defs["core/baileys.js"] = (module: any, exports: any, require: any, __dirname: string) => {
'use strict';

// One place that imports Baileys, so the rest of the code never cares how it is exported.
const mod = require('@whiskeysockets/baileys');
const def = mod && mod.default;

const pick = (name) => (mod && mod[name] !== undefined ? mod[name] : def ? def[name] : undefined);

const makeWASocket = [mod && mod.makeWASocket, def && def.default, def, mod].find((x) => typeof x === 'function');

module.exports = {
  makeWASocket,
  DisconnectReason: pick('DisconnectReason'),
  fetchLatestBaileysVersion: pick('fetchLatestBaileysVersion'),
  makeCacheableSignalKeyStore: pick('makeCacheableSignalKeyStore'),
  Browsers: pick('Browsers'),
  initAuthCreds: pick('initAuthCreds'),
  BufferJSON: pick('BufferJSON'),
  proto: pick('proto'),
  extractMessageContent: pick('extractMessageContent'),
  getContentType: pick('getContentType'),
};

};

// ---- core/db.js
__defs["core/db.js"] = (module: any, exports: any, require: any, __dirname: string) => {
'use strict';

const { createClient } = require('@supabase/supabase-js');
const { config, log } = require('./config');

class Database {
  constructor() {
    this.client = createClient(config.supabaseUrl, config.supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    this.messageBuffer = [];
    this.commandBuffer = [];
    this.userBuffer = new Map();
    this.flushTimer = null;
  }

  // Fails loudly (once, at boot) if the tables are missing or the key is wrong.
  async init() {
    const { error } = await this.client.from('wb_settings').select('key').limit(1);
    if (error) {
      throw new Error('Cannot reach Supabase tables (' + error.message + '). Check SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY and that the wb_ tables exist.');
    }
    this.flushTimer = setInterval(() => this.flush().catch(() => {}), 5000);
    this.flushTimer.unref();
  }

  // ---------- settings ----------
  async loadSettings() {
    const { data, error } = await this.client.from('wb_settings').select('key,value');
    if (error) throw error;
    return new Map((data || []).map((r) => [r.key, r.value]));
  }

  async saveSetting(key, value) {
    const { error } = await this.client.from('wb_settings').upsert({ key, value }, { onConflict: 'key' });
    if (error) throw error;
  }

  // ---------- users ----------
  async upsertOwner(phone) {
    const { error } = await this.client
      .from('wb_users')
      .upsert({ jid: phone + '@s.whatsapp.net', phone, role: 'owner' }, { onConflict: 'jid' });
    if (error) log.warn('Could not register owner user: ' + error.message);
  }

  async loadBannedJids() {
    const { data, error } = await this.client.from('wb_users').select('jid').eq('is_banned', true);
    if (error) { log.warn('Could not load banned users: ' + error.message); return []; }
    return (data || []).map((r) => r.jid);
  }

  touchUser(jid, phone, name, ranCommand) {
    if (!jid) return;
    const cur = this.userBuffer.get(jid) || { jid, phone: phone || null, name: null, cmds: 0 };
    if (phone) cur.phone = phone;
    if (name) cur.name = name;
    if (ranCommand) cur.cmds += 1;
    this.userBuffer.set(jid, cur);
  }

  // ---------- logs (buffered, never throw into the message pipeline) ----------
  logMessage(row) {
    this.messageBuffer.push(row);
    if (this.messageBuffer.length >= 100) this.flush().catch(() => {});
  }

  logCommand(row) {
    this.commandBuffer.push(row);
  }

  async logEvent(type, detail = {}) {
    try {
      await this.client.from('wb_events').insert({ type, detail });
    } catch (_) { /* best effort */ }
  }

  async flush() {
    const messages = this.messageBuffer.splice(0);
    const commands = this.commandBuffer.splice(0);
    const users = Array.from(this.userBuffer.values());
    this.userBuffer.clear();

    try {
      if (messages.length) {
        const { error } = await this.client.from('wb_messages').insert(messages);
        if (error) log.warn('Message log flush failed: ' + error.message);
      }
      if (commands.length) {
        const { error } = await this.client.from('wb_command_logs').insert(commands);
        if (error) log.warn('Command log flush failed: ' + error.message);
      }
      if (users.length) {
        const { error } = await this.client.rpc('wb_bump_users', { p: users });
        if (error) log.warn('User flush failed: ' + error.message);
      }
    } catch (e) {
      log.warn('Flush error: ' + e.message);
    }
  }

  // ---------- generic key/value + cache for future commands ----------
  async kvGet(scope, scopeId, key, fallback = null) {
    const { data } = await this.client
      .from('wb_kv').select('value').eq('scope', scope).eq('scope_id', scopeId || '').eq('key', key).maybeSingle();
    return data ? data.value : fallback;
  }

  async kvSet(scope, scopeId, key, value) {
    const { error } = await this.client
      .from('wb_kv').upsert({ scope, scope_id: scopeId || '', key, value }, { onConflict: 'scope,scope_id,key' });
    if (error) throw error;
  }

  async kvList(scope, key) {
    const { data, error } = await this.client.from('wb_kv').select('scope_id,value').eq('scope', scope).eq('key', key);
    if (error) throw error;
    return data || [];
  }

  async cacheGet(key) {
    const { data } = await this.client
      .from('wb_cache').select('value,expires_at').eq('key', key).maybeSingle();
    if (!data) return null;
    if (new Date(data.expires_at).getTime() < Date.now()) return null;
    return data.value;
  }

  async cacheSet(key, value, ttlSeconds = 3600) {
    const expires_at = new Date(Date.now() + ttlSeconds * 1000).toISOString();
    const { error } = await this.client.from('wb_cache').upsert({ key, value, expires_at }, { onConflict: 'key' });
    if (error) throw error;
  }

  async stop() {
    if (this.flushTimer) clearInterval(this.flushTimer);
    await this.flush();
  }
}

module.exports = Database;

};

// ---- core/auth.js
__defs["core/auth.js"] = (module: any, exports: any, require: any, __dirname: string) => {
'use strict';

// Baileys auth state stored in Supabase (table wb_auth) instead of on disk.
// Each row = one auth "file" (creds.json, session-xxx.json, pre-key-N.json ...), so the
// session survives redeploys and can move between Railway accounts: just reuse the same Supabase.

const { initAuthCreds, BufferJSON, proto } = require('./baileys');
const { decodeSessionId } = require('./session');
const { log } = require('./config');

const fixName = (f) => f.replace(/\//g, '__').replace(/:/g, '-');
const chunk = (arr, n) => {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
};

async function loadRows(client) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from('wb_auth').select('key,value').range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  return new Map(rows.map((r) => [r.key, r.value]));
}

async function upsertRows(client, rows) {
  for (const part of chunk(rows, 100)) {
    const { error } = await client.from('wb_auth').upsert(part, { onConflict: 'key' });
    if (error) throw error;
  }
}

async function deleteKeys(client, keys) {
  for (const part of chunk(keys, 100)) {
    const { error } = await client.from('wb_auth').delete().in('key', part);
    if (error) throw error;
  }
}

async function hasStoredCreds(client) {
  const { data, error } = await client.from('wb_auth').select('key').eq('key', 'creds.json').maybeSingle();
  if (error) throw error;
  return !!data;
}

// Writes a decoded session ID into Supabase. Used once, when Supabase has no session yet.
async function importSessionId(client, sessionId) {
  const files = decodeSessionId(sessionId);
  const rows = Object.entries(files).map(([key, value]) => ({ key, value }));
  await upsertRows(client, rows);
  return rows.length;
}

// Reads an older on-disk Baileys session (a folder of creds.json, session-*.json ...) into Supabase.
async function importAuthDir(client, dir) {
  const fs = require('fs');
  const path = require('path');
  if (!dir || !fs.existsSync(path.join(dir, 'creds.json'))) return 0;
  const rows = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ key: f, value: fs.readFileSync(path.join(dir, f), 'utf8') }));
  await upsertRows(client, rows);
  return rows.length;
}

async function useSupabaseAuthState(client) {
  const cache = await loadRows(client);
  let chain = Promise.resolve();
  const enqueue = (fn) => {
    chain = chain.then(fn).catch((e) => log.error('Auth write failed: ' + e.message));
    return chain;
  };

  const parse = (str) => JSON.parse(str, BufferJSON.reviver);
  const stringify = (obj) => JSON.stringify(obj, BufferJSON.replacer);

  const credsStr = cache.get('creds.json');
  const creds = credsStr ? parse(credsStr) : initAuthCreds();

  const state = {
    creds,
    keys: {
      get: async (type, ids) => {
        const data = {};
        for (const id of ids) {
          const str = cache.get(fixName(type + '-' + id + '.json'));
          if (!str) continue;
          let value = parse(str);
          if (type === 'app-state-sync-key' && value) {
            value = proto.Message.AppStateSyncKeyData.fromObject(value);
          }
          data[id] = value;
        }
        return data;
      },
      set: async (data) => {
        const upserts = [];
        const removals = [];
        for (const category of Object.keys(data)) {
          for (const id of Object.keys(data[category])) {
            const name = fixName(category + '-' + id + '.json');
            const value = data[category][id];
            if (value) {
              const str = stringify(value);
              cache.set(name, str);
              upserts.push({ key: name, value: str });
            } else {
              cache.delete(name);
              removals.push(name);
            }
          }
        }
        await enqueue(async () => {
          if (upserts.length) await upsertRows(client, upserts);
          if (removals.length) await deleteKeys(client, removals);
        });
      },
    },
  };

  const saveCreds = async () => {
    const str = stringify(state.creds);
    cache.set('creds.json', str);
    await enqueue(() => upsertRows(client, [{ key: 'creds.json', value: str }]));
  };

  // Wipe the stored session (used after a logout) and start from fresh credentials.
  const clear = async () => {
    const keys = Array.from(cache.keys());
    cache.clear();
    await enqueue(() => deleteKeys(client, keys));
    Object.assign(state.creds, initAuthCreds());
  };

  return { state, saveCreds, clear };
}

module.exports = { useSupabaseAuthState, importSessionId, importAuthDir, hasStoredCreds };

};

// ---- core/commands.js
__defs["core/commands.js"] = (module: any, exports: any, require: any, __dirname: string) => {
'use strict';

const fs = require('fs');
const path = require('path');
const { log } = require('./config');

// Loads every file in /commands automatically. Adding a command later = adding one file.
//
// A command file exports:
//   name        (string, required)       the word people type
//   aliases     (string[], optional)
//   description (string, optional)
//   ownerOnly   (bool, optional)         only the owner can run it
//   groupOnly   (bool, optional)         only works inside groups
//   noPrefix    (bool, optional)         owner can also type it without the prefix
//   cooldown    (seconds, optional)      per user, owner is exempt
//   run(ctx)    (async fn, required)     ctx.reply(), ctx.react(), ctx.args, ctx.bot, ctx.db ...
class CommandRegistry {
  // `preloaded` (optional) is a list of already-required command modules; used by the single-file bundle.
  constructor(dir, preloaded) {
    this.dir = dir;
    this.preloaded = preloaded || null;
    this.map = new Map();
    this.list = [];
  }

  load() {
    this.map.clear();
    this.list = [];
    let entries = [];
    if (this.preloaded) {
      entries = this.preloaded.map((m, i) => ({ file: 'command-' + i, load: () => m }));
    } else if (fs.existsSync(this.dir)) {
      entries = fs
        .readdirSync(this.dir)
        .filter((f) => f.endsWith('.js') && !f.startsWith('_'))
        .map((f) => ({ file: f, load: () => require(path.join(this.dir, f)) }));
    }

    for (const { file, load } of entries) {
      try {
        const cmd = load();
        if (!cmd || typeof cmd.name !== 'string' || typeof cmd.run !== 'function') {
          log.warn('Skipping commands/' + file + ' (needs a name and a run function)');
          continue;
        }
        const names = [cmd.name, ...(cmd.aliases || [])].map((n) => String(n).toLowerCase());
        for (const n of names) {
          if (this.map.has(n)) log.warn('Duplicate command name "' + n + '" in commands/' + file + ' (ignored)');
          else this.map.set(n, cmd);
        }
        this.list.push(cmd);
      } catch (e) {
        log.error('Failed to load commands/' + file + ': ' + e.message);
      }
    }
    log.info('Loaded ' + this.list.length + ' command(s): ' + this.list.map((c) => c.name).join(', '));
  }

  get(name) {
    return this.map.get(String(name || '').toLowerCase());
  }
}

module.exports = CommandRegistry;

};

// ---- core/Bot.js
__defs["core/Bot.js"] = (module: any, exports: any, require: any, __dirname: string) => {
'use strict';

// ---------------------------------------------------------------------------
// The bot core ("constructor"). It is created ONE time, in index.js, and owns:
//   - the WhatsApp connection (reconnects, logout, replaced-session handling)
//   - pairing by code
//   - the message pipeline (dedupe, owner detection, ban/gate checks, cooldowns)
//   - command dispatch with error isolation and logging
// Commands never touch any of this; they only receive a ready-made ctx.
// ---------------------------------------------------------------------------

const path = require('path');
const { config, log, digits } = require('./config');
const Database = require('./db');
const CommandRegistry = require('./commands');
const { useSupabaseAuthState, importSessionId, importAuthDir, hasStoredCreds } = require('./auth');
const {
  makeWASocket,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  Browsers,
  extractMessageContent,
  getContentType,
} = require('./baileys');

let created = false;

// Baileys wants a logger object; this one stays silent (our own log lines are enough).
const silentLogger = {
  level: 'silent',
  trace() {}, debug() {}, info() {}, warn() {}, error() {}, fatal() {},
  child() { return silentLogger; },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const toNumber = (v) => {
  if (v == null) return 0;
  if (typeof v === 'number') return v;
  if (typeof v.toNumber === 'function') return v.toNumber();
  if (typeof v.low === 'number') return v.low;
  return Number(v) || 0;
};

const jidDigits = (jid) => digits(String(jid || '').split('@')[0].split(':')[0]);

class Bot {
  constructor() {
    if (created) throw new Error('The bot core can only be created once.');
    created = true;

    this.db = new Database();
    this.commands = new CommandRegistry(path.join(__dirname, '..', 'commands'), globalThis.__PRELOADED_COMMANDS__);
    this.logger = silentLogger;

    this.settings = new Map();
    this.banned = new Set();
    this.ownerLids = new Set();
    this.seen = new Set();
    this.cooldowns = new Map();
    this.groupBot = new Map(); // group jid -> bot is ON in that group
    this.groupAdmins = new Map(); // group jid -> { at, admins:Set } (short cache)

    this.auth = null;
    this.sock = null;
    this.state = 'starting'; // starting | needs_pairing | connecting | open | reconnecting | replaced | logged_out
    this.botJid = null;
    this.pairing = null;
    this.qrSeen = false;
    this.stopping = false;
    this.retry = 0;
    this.reconnectTimer = null;
    this.lastPairAt = 0;
    this.startedAt = Date.now();
  }

  // ------------------------------------------------------------------ boot
  async start() {
    await this.db.init();
    this.settings = await this.db.loadSettings();

    for (const jid of await this.db.loadBannedJids()) this.banned.add(jid);
    for (const lid of this.setting('owner_lids', [])) this.ownerLids.add(digits(lid));
    for (const n of this.owners()) await this.db.upsertOwner(n);
    try {
      for (const r of await this.db.kvList('group', 'bot_enabled')) this.groupBot.set(r.scope_id, r.value === true);
    } catch (e) {
      log.warn('Could not load per-group bot state: ' + e.message);
    }

    this.commands.load();

    // A session is imported ONLY when Supabase has none yet. After that the live session (which
    // rotates keys all the time) lives in Supabase and these sources are ignored.
    // Order: 1) an older on-disk session on the Railway volume (the freshest copy),
    //        2) the SESSION_ID variable.
    if (!(await hasStoredCreds(this.db.client))) {
      try {
        const fromDisk = await importAuthDir(this.db.client, config.authImportDir);
        if (fromDisk) {
          log.info('Imported the existing on-disk session into Supabase (' + fromDisk + ' files)');
          await this.db.logEvent('session_imported', { files: fromDisk, via: 'volume' });
        } else if (config.sessionId) {
          const files = await importSessionId(this.db.client, config.sessionId);
          log.info('Imported SESSION_ID into Supabase (' + files + ' files)');
          await this.db.logEvent('session_imported', { files, via: 'env' });
        }
      } catch (e) {
        log.error('Session import failed: ' + e.message);
      }
    }

    this.auth = await useSupabaseAuthState(this.db.client);
    await this.connect();
  }

  async stop() {
    this.stopping = true;
    clearTimeout(this.reconnectTimer);
    this.teardownSocket();
    await this.db.stop();
  }

  // -------------------------------------------------------------- settings
  setting(key, fallback) {
    return this.settings.has(key) ? this.settings.get(key) : fallback;
  }

  async setSetting(key, value) {
    await this.db.saveSetting(key, value);
    this.settings.set(key, value);
  }

  isEnabled() {
    return this.setting('bot_enabled', false) === true;
  }

  // Groups have their own ON/OFF. Private chats follow the global setting.
  isEnabledIn(chat, isGroup) {
    return isGroup ? this.groupBot.get(chat) === true : this.isEnabled();
  }

  async setEnabledIn(chat, isGroup, value) {
    if (isGroup) {
      await this.db.kvSet('group', chat, 'bot_enabled', value);
      this.groupBot.set(chat, value);
    } else {
      await this.setSetting('bot_enabled', value);
    }
  }

  async isGroupAdmin(sock, chat, candidates) {
    try {
      let entry = this.groupAdmins.get(chat);
      if (!entry || Date.now() - entry.at > 60000) {
        const meta = await sock.groupMetadata(chat);
        entry = { at: Date.now(), admins: new Set() };
        for (const p of meta.participants || []) {
          if (!p.admin) continue;
          for (const v of [p.id, p.lid, p.phoneNumber, p.jid]) {
            const d = jidDigits(v);
            if (d) entry.admins.add(d);
          }
        }
        this.groupAdmins.set(chat, entry);
      }
      return candidates.some((c) => entry.admins.has(jidDigits(c)));
    } catch (e) {
      log.warn('Could not check group admins: ' + e.message);
      return false;
    }
  }

  owners() {
    const fromDb = this.setting('owners', []);
    const all = [...config.ownerNumbers, ...(Array.isArray(fromDb) ? fromDb : [])].map(digits).filter(Boolean);
    return Array.from(new Set(all));
  }

  // ------------------------------------------------------------ connection
  teardownSocket() {
    const sock = this.sock;
    this.sock = null;
    if (!sock) return;
    try { sock.ev.removeAllListeners(); } catch (_) { /* ignore */ }
    try { sock.end(undefined); } catch (_) { /* ignore */ }
  }

  scheduleReconnect(ms) {
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      this.connect().catch((e) => {
        log.error('Reconnect failed: ' + e.message);
        this.scheduleReconnect(10000);
      });
    }, ms);
  }

  async connect() {
    if (this.stopping) return;
    clearTimeout(this.reconnectTimer);
    this.teardownSocket();
    this.qrSeen = false;

    const registered = !!this.auth.state.creds.registered;
    this.state = registered ? 'connecting' : 'needs_pairing';

    let version;
    try {
      ({ version } = await fetchLatestBaileysVersion());
    } catch (_) {
      log.warn('Could not fetch the latest WhatsApp Web version, using the built-in one');
    }

    const sock = makeWASocket({
      version,
      logger: this.logger,
      printQRInTerminal: false,
      browser: Browsers.ubuntu('Chrome'),
      auth: {
        creds: this.auth.state.creds,
        keys: makeCacheableSignalKeyStore(this.auth.state.keys, this.logger),
      },
      markOnlineOnConnect: false,
      syncFullHistory: false,
      generateHighQualityLinkPreview: false,
      getMessage: async () => undefined,
    });
    this.sock = sock;

    sock.ev.on('creds.update', () => this.auth.saveCreds());
    sock.ev.on('connection.update', (u) => this.onConnectionUpdate(sock, u));
    sock.ev.on('messages.upsert', (e) => this.onUpsert(sock, e));

    if (!registered && config.pairNumber) {
      this.requestPairing(config.pairNumber)
        .then((code) => log.info('Pair code for ' + config.pairNumber + ': ' + code))
        .catch((e) => log.warn('Auto pairing failed: ' + e.message));
    }
  }

  async reconnect() {
    this.retry = 0;
    await this.connect();
  }

  async onConnectionUpdate(sock, update) {
    if (sock !== this.sock) return; // stale socket
    const { connection, lastDisconnect, qr } = update;

    if (qr) this.qrSeen = true;

    if (connection === 'open') {
      this.state = 'open';
      this.retry = 0;
      this.pairing = null;
      this.botJid = sock.user && sock.user.id ? sock.user.id : null;
      log.info('Connected as ' + (jidDigits(this.botJid) || 'unknown number'));
      this.db.logEvent('connected', { number: jidDigits(this.botJid) });
      this.resolveOwnerLids(sock).catch(() => {});
    }

    if (connection === 'close') {
      await this.onClose(lastDisconnect);
    }
  }

  async onClose(lastDisconnect) {
    const code = lastDisconnect && lastDisconnect.error && lastDisconnect.error.output
      ? lastDisconnect.error.output.statusCode
      : undefined;
    log.warn('Connection closed (code ' + code + ')');
    this.db.logEvent('closed', { code: code === undefined ? null : code });
    if (this.stopping) return;

    if (code === DisconnectReason.loggedOut) {
      log.warn('The linked device was logged out. Clearing the saved session; link again from the panel.');
      this.state = 'logged_out';
      this.pairing = null;
      await this.auth.clear();
      this.db.logEvent('logged_out');
      this.scheduleReconnect(2000);
      return;
    }

    if (code === DisconnectReason.connectionReplaced) {
      // Another process is using this exact session. Reconnecting would start a fight.
      this.state = 'replaced';
      log.error('This session was opened somewhere else (is the old bot still running?). Stopped. Use the panel to reconnect.');
      return;
    }

    if (code === DisconnectReason.restartRequired) {
      this.scheduleReconnect(500); // normal right after pairing
      return;
    }

    this.state = 'reconnecting';
    this.retry += 1;
    const delay = Math.min(30000, 2000 * 2 ** Math.min(this.retry, 4));
    log.info('Reconnecting in ' + Math.round(delay / 1000) + 's (attempt ' + this.retry + ')');
    this.scheduleReconnect(delay);
  }

  // Best effort: newer WhatsApp versions can show people as @lid ids instead of phone numbers.
  async resolveOwnerLids(sock) {
    const mapping = sock.signalRepository && sock.signalRepository.lidMapping;
    if (!mapping || typeof mapping.getLIDForPN !== 'function') return;
    let changed = false;
    for (const n of this.owners()) {
      const lid = await mapping.getLIDForPN(n + '@s.whatsapp.net');
      const d = jidDigits(lid);
      if (d && !this.ownerLids.has(d)) {
        this.ownerLids.add(d);
        changed = true;
      }
    }
    if (changed) await this.setSetting('owner_lids', Array.from(this.ownerLids));
  }

  // --------------------------------------------------------------- pairing
  async requestPairing(phone) {
    const num = digits(phone);
    if (num.length < 8 || num.length > 15) {
      throw new Error('Enter the number with country code, digits only (example: 18763991485)');
    }
    if (this.auth.state.creds.registered) {
      throw new Error('This session is already linked. Nothing to pair.');
    }
    if (Date.now() - this.lastPairAt < 15000) {
      throw new Error('Wait a few seconds before asking for another code');
    }
    this.lastPairAt = Date.now();

    if (!this.sock || this.state !== 'needs_pairing') await this.connect();

    // WhatsApp is ready for a code once it has sent the first QR.
    const started = Date.now();
    while (!this.qrSeen && Date.now() - started < 12000) await sleep(300);

    const code = await this.sock.requestPairingCode(num);
    this.pairing = { code, phone: num, at: Date.now() };
    await this.db.logEvent('pair_code_requested', { phone: num });
    return code;
  }

  // Used by the panel: replace the stored session with a pasted session ID.
  async importSession(sessionId) {
    if (this.state === 'open') {
      throw new Error('The bot is connected right now. Importing a session would overwrite the live one.');
    }
    await this.auth.clear();
    const files = await importSessionId(this.db.client, sessionId);
    this.auth = await useSupabaseAuthState(this.db.client);
    await this.db.logEvent('session_imported', { files, via: 'panel' });
    await this.connect();
    return files;
  }

  status() {
    const p = this.pairing;
    return {
      name: config.botName,
      state: this.state,
      number: jidDigits(this.botJid) || null,
      enabled: this.isEnabled(),
      activeGroups: Array.from(this.groupBot.values()).filter(Boolean).length,
      pairing: p ? { code: p.code, phone: p.phone, ageSeconds: Math.round((Date.now() - p.at) / 1000) } : null,
      uptimeSeconds: Math.round((Date.now() - this.startedAt) / 1000),
    };
  }

  // -------------------------------------------------------------- messages
  onUpsert(sock, event) {
    if (sock !== this.sock || event.type !== 'notify') return;
    for (const msg of event.messages) {
      this.handleMessage(sock, msg).catch((e) => log.error('Message error: ' + (e && e.stack ? e.stack : e)));
    }
  }

  remember(id) {
    this.seen.add(id);
    if (this.seen.size > 3000) {
      const first = this.seen.values().next().value;
      this.seen.delete(first);
    }
  }

  extractText(m) {
    return (
      m.conversation ||
      (m.extendedTextMessage && m.extendedTextMessage.text) ||
      (m.imageMessage && m.imageMessage.caption) ||
      (m.videoMessage && m.videoMessage.caption) ||
      (m.documentMessage && m.documentMessage.caption) ||
      (m.buttonsResponseMessage && m.buttonsResponseMessage.selectedButtonId) ||
      (m.listResponseMessage && m.listResponseMessage.singleSelectReply && m.listResponseMessage.singleSelectReply.selectedRowId) ||
      (m.templateButtonReplyMessage && m.templateButtonReplyMessage.selectedId) ||
      ''
    );
  }

  isOwnerMessage(key, sender, isGroup) {
    // A message sent from the bot's own account is the operator typing.
    if (key.fromMe) return true;
    const owners = new Set(this.owners());
    const candidates = [sender, key.participant, key.participantPn, key.participantAlt, key.senderPn];
    if (!isGroup) candidates.push(key.remoteJid, key.remoteJidAlt);
    for (const c of candidates) {
      const d = jidDigits(c);
      if (d && (owners.has(d) || this.ownerLids.has(d))) return true;
    }
    return false;
  }

  async handleMessage(sock, msg) {
    const key = msg.key;
    if (!key || !key.remoteJid || !msg.message) return;

    const chat = key.remoteJid;
    if (chat === 'status@broadcast' || chat.endsWith('@broadcast') || chat.endsWith('@newsletter')) return;

    const id = key.id;
    if (!id || this.seen.has(id)) return;
    this.remember(id);
    if (key.fromMe && id.startsWith('BAE5')) return; // sent by this library

    // Ignore the backlog WhatsApp replays after a reconnect.
    const ts = toNumber(msg.messageTimestamp);
    if (ts && ts * 1000 < this.startedAt - 60000) return;

    const content = extractMessageContent(msg.message);
    if (!content) return;
    const type = getContentType(content);
    if (type === 'protocolMessage' || type === 'senderKeyDistributionMessage') return;

    const text = String(this.extractText(content) || '').trim();
    const isGroup = chat.endsWith('@g.us');
    const sender = isGroup
      ? key.participant || (key.fromMe ? this.botJid : null)
      : key.fromMe ? this.botJid : chat;
    if (!sender) return;

    const isOwner = this.isOwnerMessage(key, sender, isGroup);

    // Bookkeeping (buffered, never blocks or breaks replies)
    this.db.touchUser(sender, sender.endsWith('@s.whatsapp.net') ? jidDigits(sender) : null, msg.pushName || null, false);
    if (this.setting('log_messages', true)) {
      this.db.logMessage({
        msg_id: id,
        chat_jid: chat,
        sender_jid: sender,
        from_me: !!key.fromMe,
        type,
        text: this.setting('log_message_text', false) ? text.slice(0, 1000) : null,
        ts: new Date((ts || Date.now() / 1000) * 1000).toISOString(),
      });
    }

    if (!text) return;
    if (this.banned.has(sender) && !isOwner) return;

    // ---- command parsing
    const prefix = String(this.setting('prefix', config.defaultPrefix) || '.');
    let body = text;
    let usedPrefix = false;
    if (body.startsWith(prefix)) {
      body = body.slice(prefix.length).trim();
      usedPrefix = true;
    }
    const parts = body.split(/\s+/).filter(Boolean);
    if (!parts.length) return;
    const name = parts.shift().toLowerCase();
    const cmd = this.commands.get(name);
    if (!cmd) return;

    // Prefix-less commands are only for the owner, so normal chat never triggers them.
    if (!usedPrefix && !(cmd.noPrefix && isOwner)) return;

    // Where the bot is OFF (a group that never turned it on, or the global switch in private chats),
    // only commands marked alwaysOn (like "bot on") are heard.
    if (!cmd.alwaysOn && !this.isEnabledIn(chat, isGroup)) return;

    const reply = (t, opts = {}) => sock.sendMessage(chat, { text: t }, { quoted: msg, ...opts });

    if (cmd.ownerOnly && !isOwner) return reply('⛔ Only the owner can use that command.');
    if (cmd.groupOnly && !isGroup) return reply('👥 That command only works in groups.');

    if (cmd.cooldown && !isOwner) {
      const k = sender + ':' + cmd.name;
      const until = this.cooldowns.get(k) || 0;
      if (Date.now() < until) {
        return reply('⏳ Slow down. Try again in ' + Math.ceil((until - Date.now()) / 1000) + 's.');
      }
      this.cooldowns.set(k, Date.now() + cmd.cooldown * 1000);
    }

    const ctx = {
      bot: this,
      sock,
      msg,
      chat,
      sender,
      isGroup,
      isOwner,
      text,
      prefix,
      command: cmd.name,
      args: parts,
      db: this.db,
      config,
      reply,
      isAdmin: async () => isGroup && this.isGroupAdmin(sock, chat, [sender, key.participant, key.participantPn, key.participantAlt]),
      react: (emoji) => sock.sendMessage(chat, { react: { text: emoji, key } }),
    };

    const started = Date.now();
    let success = true;
    let error = null;
    try {
      await cmd.run(ctx);
    } catch (e) {
      success = false;
      error = String(e && e.message ? e.message : e).slice(0, 500);
      log.error('Command "' + cmd.name + '" failed: ' + (e && e.stack ? e.stack : e));
      try { await reply('⚠️ Something went wrong running that command.'); } catch (_) { /* ignore */ }
    }

    this.db.logCommand({
      command: cmd.name,
      args: ctx.args.join(' ').slice(0, 500),
      user_jid: sender,
      chat_jid: chat,
      success,
      error,
      duration_ms: Date.now() - started,
    });
    this.db.touchUser(sender, null, null, true);
  }
}

module.exports = Bot;

};

// ---- core/web.js
__defs["core/web.js"] = (module: any, exports: any, require: any, __dirname: string) => {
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
  const html = globalThis.__PANEL_HTML__ || fs.readFileSync(path.join(__dirname, 'panel.html'), 'utf8');
  const page = html.replace(/__BOT_NAME__/g, config.botName);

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

};

// ---- commands/bot.js
__defs["commands/bot.js"] = (module: any, exports: any, require: any, __dirname: string) => {
'use strict';

// The only command for now:  "bot on"  (or ".bot on")
//   - in a group: turns the bot ON for that group (group admins and the owner)
//   - in a private chat: turns the bot ON (owner)
// Written with a sub-command table so adding "bot off" later is one extra entry.

const subcommands = {
  async on(ctx) {
    if (ctx.bot.isEnabledIn(ctx.chat, ctx.isGroup)) {
      return ctx.reply(ctx.isGroup ? "✅ I'm already ON in this group." : "✅ I'm already ON.");
    }
    await ctx.bot.setEnabledIn(ctx.chat, ctx.isGroup, true);
    await ctx.db.logEvent('bot_enabled', { by: ctx.sender, chat: ctx.chat });
    return ctx.reply(
      ctx.isGroup
        ? "🤖 *BOT ON*\n\nI'm active in this group now."
        : "🤖 *BOT ON*\n\nI'm active now."
    );
  },
};

module.exports = {
  name: 'bot',
  description: 'Turn the bot on',
  usage: 'bot on',
  alwaysOn: true, // must work while the bot is still off
  noPrefix: true, // the owner can type it without the prefix

  async run(ctx) {
    const allowed = ctx.isOwner || (ctx.isGroup && (await ctx.isAdmin()));
    if (!allowed) {
      // Stay silent where the bot is off, so strangers get no reaction.
      if (!ctx.bot.isEnabledIn(ctx.chat, ctx.isGroup)) return;
      return ctx.reply(ctx.isGroup ? '⛔ Only group admins can use that.' : '⛔ Only the owner can use that.');
    }
    const handler = subcommands[String(ctx.args[0] || '').toLowerCase()];
    if (!handler) return ctx.reply('Usage: ' + ctx.prefix + 'bot on');
    return handler(ctx);
  },
};

};

// ---- index.js
__defs["index.js"] = (module: any, exports: any, require: any, __dirname: string) => {
'use strict';

const { config, log } = require('./core/config');
const Bot = require('./core/Bot');
const { startWeb } = require('./core/web');

async function main() {
  const missing = [];
  if (!config.supabaseUrl) missing.push('SUPABASE_URL');
  if (!config.supabaseKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (missing.length) {
    log.error('Missing required environment variables: ' + missing.join(', '));
    process.exit(1);
  }

  // The core is created here, once, and only once. Constructing it again throws.
  const bot = new Bot();

  startWeb(bot);
  await bot.start();

  const shutdown = async (signal) => {
    log.info('Received ' + signal + ', shutting down...');
    try { await bot.stop(); } catch (e) { log.error('Shutdown error: ' + e.message); }
    process.exit(0);
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

process.on('unhandledRejection', (err) => log.error('Unhandled rejection: ' + (err && err.stack ? err.stack : err)));
process.on('uncaughtException', (err) => log.error('Uncaught exception: ' + (err && err.stack ? err.stack : err)));

main().catch((err) => {
  log.error('Fatal startup error: ' + (err && err.stack ? err.stack : err));
  process.exit(1);
});

};

(globalThis as any).__PRELOADED_COMMANDS__ = [__load('commands/bot.js')];
__load('index.js');
