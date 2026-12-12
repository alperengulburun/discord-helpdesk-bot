# Helpdesk — Discord Ticket & Moderation Bot

A production-ready Discord bot for community servers: a **private ticket system with transcripts**, **moderation tools**, a **welcome flow** and **audit logging** — all configured with slash commands, no code changes needed per server.

Built with **TypeScript**, **discord.js v14** and Node's built-in **SQLite** (no native dependencies to compile).

## Features

### 🎫 Ticket system
- `/ticket-panel` posts an embed with an **Open a ticket** button
- Members describe their issue in a **modal form**
- The bot creates a **private channel** visible only to the member and the staff role
- One open ticket per member (double-click safe)
- **Close ticket** button: saves a full **text transcript** (with attachment links) to the log channel, then deletes the channel

### 🛡️ Moderation
| Command | What it does |
|---|---|
| `/warn add <user> <reason>` | Warns a member, DMs them, keeps a history |
| `/warn list <user>` | Shows their warnings with moderator and time |
| `/warn clear <user>` | Removes all their warnings |
| `/timeout <user> <duration> [reason]` | Mutes for `10m`, `2h`, `1d`, `1h30m`… (`0` removes it) |
| `/purge <amount> [user]` | Bulk-deletes up to 100 recent messages, optionally from one user |

Role-hierarchy checks stop moderators from acting on people above them.

### 👋 Welcome & auto role
- Welcome embed with avatar and member count
- Automatic role for new members

### 📜 Audit log
Joins (with a warning for brand-new accounts), leaves, deleted and edited messages, warnings, timeouts, purges and tickets — all posted to one log channel.

### ⚙️ Per-server setup
`/setup staff-role | ticket-category | log-channel | welcome-channel | auto-role | view`

## Setup

1. **Create the bot** at <https://discord.com/developers/applications> → *New Application* → *Bot*.
   - Copy the **token**, and the **Application ID** from *General Information*.
   - Under *Privileged Gateway Intents* enable **Server Members Intent** and **Message Content Intent**.
2. **Invite it** (*OAuth2 → URL Generator*): scopes `bot` + `applications.commands`; permissions *Manage Channels, Manage Roles, Moderate Members, Manage Messages, View Channels, Send Messages, Embed Links, Attach Files, Read Message History*.
3. **Install and configure**
   ```bash
   npm install
   cp .env.example .env   # fill in DISCORD_TOKEN and CLIENT_ID (and GUILD_ID while testing)
   npm run deploy-commands
   npm run dev
   ```
4. **In Discord** run `/setup staff-role`, `/setup log-channel`, optionally `/setup ticket-category`, then `/ticket-panel`.

Requires Node.js 22.5+.

## Production

```bash
npm run build
npm start
```
Runs anywhere Node runs: a small VPS with `pm2`/systemd, Railway, Fly.io or Docker. Keep the `data/` folder on persistent storage — it holds the SQLite database.

## Development

```bash
npm test          # unit tests (duration parsing, transcripts, database, command definitions)
npm run typecheck
```

### Project structure
```
src/
  index.ts            client, intents, event + interaction routing
  deploy-commands.ts  registers slash commands
  db.ts               SQLite store: settings, tickets, warnings
  tickets.ts          open button → modal → private channel → close + transcript
  commands/           /setup, /ticket-panel, /warn, /timeout, /purge
  events/             welcome/auto role, join/leave and message logs
  lib/                duration parsing, transcript builder, logging helper
test/                 node:test unit tests
```

## License
MIT
