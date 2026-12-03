'use strict';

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
};

const stamp = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
const log = {
  info: (m) => console.log('[' + stamp() + '] INFO  ' + m),
  warn: (m) => console.warn('[' + stamp() + '] WARN  ' + m),
  error: (m) => console.error('[' + stamp() + '] ERROR ' + m),
};

module.exports = { config, log, digits };
