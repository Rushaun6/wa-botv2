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
const pino = require('pino');
const { config, log, digits } = require('./config');
const Database = require('./db');
const CommandRegistry = require('./commands');
const { useSupabaseAuthState, importSessionId, hasStoredCreds } = require('./auth');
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
    this.commands = new CommandRegistry(path.join(__dirname, '..', 'commands'));
    this.logger = pino({ level: 'silent' });

    this.settings = new Map();
    this.banned = new Set();
    this.ownerLids = new Set();
    this.seen = new Set();
    this.cooldowns = new Map();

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

    this.commands.load();

    // The session ID is imported ONLY when Supabase has no session yet. After that the live
    // session (which rotates keys all the time) lives in Supabase and the env var is ignored.
    if (config.sessionId && !(await hasStoredCreds(this.db.client))) {
      try {
        const files = await importSessionId(this.db.client, config.sessionId);
        log.info('Imported session ID into Supabase (' + files + ' files)');
        await this.db.logEvent('session_imported', { files, via: 'env' });
      } catch (e) {
        log.error('SESSION_ID could not be imported: ' + e.message);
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

    // While the bot is OFF, only the owner is heard.
    if (!this.isEnabled() && !isOwner) return;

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
