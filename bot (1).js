'use strict';

// The only command for now:  "bot on"  (or ".bot on")
// Written with a sub-command table so adding "bot off" later is one extra entry.

const subcommands = {
  async on(ctx) {
    if (ctx.bot.isEnabled()) return ctx.reply('✅ The bot is already ON.');
    await ctx.bot.setSetting('bot_enabled', true);
    await ctx.db.logEvent('bot_enabled', { by: ctx.sender });
    return ctx.reply('✅ The bot is now ON.');
  },
};

module.exports = {
  name: 'bot',
  description: 'Turn the bot on',
  usage: 'bot on',
  ownerOnly: true,
  noPrefix: true,

  async run(ctx) {
    const sub = String(ctx.args[0] || '').toLowerCase();
    const handler = subcommands[sub];
    if (!handler) return ctx.reply('Usage: ' + ctx.prefix + 'bot on');
    return handler(ctx);
  },
};
