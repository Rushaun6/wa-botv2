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
  constructor(dir) {
    this.dir = dir;
    this.map = new Map();
    this.list = [];
  }

  load() {
    this.map.clear();
    this.list = [];
    if (!fs.existsSync(this.dir)) return;

    const files = fs.readdirSync(this.dir).filter((f) => f.endsWith('.js') && !f.startsWith('_'));
    for (const file of files) {
      try {
        const cmd = require(path.join(this.dir, file));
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
