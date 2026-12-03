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
