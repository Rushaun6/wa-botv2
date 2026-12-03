# WhatsApp Bot

A WhatsApp bot with a one-time core, Supabase storage and a small pairing panel.
Only one command exists for now: **`bot on`**.

## Files

```
index.js            starts everything (creates the core once)
core/Bot.js         the core: connection, reconnects, pairing, message pipeline, command dispatch
core/auth.js        stores the WhatsApp session in Supabase
core/session.js     reads/writes session IDs (WABOT1:...)
core/db.js          Supabase helpers (settings, users, logs, kv, cache)
core/commands.js    loads every file in /commands automatically
core/web.js         pairing panel + /health
core/panel.html     the panel page
core/config.js      env variables + logger
core/baileys.js     the single place Baileys is imported
commands/bot.js     the "bot on" command
```

## Railway variables

| Variable | Value |
|---|---|
| `SUPABASE_URL` | `https://qpyxfakgqdpogmrmhzcz.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase dashboard > Project Settings > API > `service_role` key |
| `OWNER_NUMBER` | `18763991485` |
| `SESSION_ID` | the contents of `whatsapp-session.txt` (optional, see below) |
| `PANEL_PASSWORD` | any password you choose (protects the panel) |
| `YOUTUBE_API_KEY` | your YouTube key (not used yet) |
| `PREFIX` | optional, default `.` |
| `PAIR_NUMBER` | optional, requests a pair code on boot |

## Starting it

1. Push these files to GitHub (keep the `core` and `commands` folders) and create a Railway project from the repo.
2. Add the variables above. Generate a domain for the service so you can open the panel.
3. Deploy. If `SESSION_ID` is set, the bot links itself. Otherwise open the panel and either paste a session ID or enter the number to get a pair code.
4. From the owner number send `bot on` (or `.bot on`).

## How the session works

- The live session is stored in the Supabase table `wb_auth`, not on Railway's disk.
- `SESSION_ID` is imported **only when Supabase has no session yet**. After that the env var is ignored, because the stored session keeps changing and re-importing an old copy would break it.
- Moving to another Railway account: deploy the same code with the same Supabase variables. No new pairing needed.
- Run only one copy at a time. Two copies on the same session knock each other off (the panel shows "Session in use elsewhere"). Stop the old bot first.

## Bot behaviour

- The bot starts OFF. While OFF it only listens to the owner. `bot on` turns it on for everyone.
- `bot on` works with or without the prefix, owner only.
- Every command run is logged in `wb_command_logs`; users, groups and events have their own tables.
- Message text is not stored by default (only metadata). Set `log_message_text` to `true` in `wb_settings` if you want it.

## Adding a command later

Create a file in `commands/`, for example `commands/ping.js`:

```js
module.exports = {
  name: 'ping',
  description: 'Check the bot',
  cooldown: 5,
  async run(ctx) {
    await ctx.reply('pong');
  },
};
```

Options: `aliases`, `ownerOnly`, `groupOnly`, `noPrefix`, `cooldown`. Inside `run` you get `ctx.reply()`, `ctx.react()`, `ctx.args`, `ctx.sender`, `ctx.isGroup`, `ctx.isOwner`, `ctx.db` and `ctx.config` (the YouTube key is `ctx.config.youtubeApiKey`). Nothing in the core needs to change.
