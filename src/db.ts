import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export type GuildSettings = {
  guild_id: string;
  staff_role_id: string | null;
  ticket_category_id: string | null;
  log_channel_id: string | null;
  welcome_channel_id: string | null;
  auto_role_id: string | null;
};

export type Ticket = {
  id: number;
  guild_id: string;
  channel_id: string;
  owner_id: string;
  topic: string;
  status: "open" | "closed";
  created_at: string;
  closed_at: string | null;
};

export type Warning = {
  id: number;
  guild_id: string;
  user_id: string;
  moderator_id: string;
  reason: string;
  created_at: string;
};

const SETTING_KEYS = [
  "staff_role_id",
  "ticket_category_id",
  "log_channel_id",
  "welcome_channel_id",
  "auto_role_id",
] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

export class Store {
  private db: DatabaseSync;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS guild_settings (
        guild_id TEXT PRIMARY KEY,
        staff_role_id TEXT,
        ticket_category_id TEXT,
        log_channel_id TEXT,
        welcome_channel_id TEXT,
        auto_role_id TEXT
      );
      CREATE TABLE IF NOT EXISTS tickets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        channel_id TEXT NOT NULL DEFAULT '',
        owner_id TEXT NOT NULL,
        topic TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        closed_at TEXT
      );
      CREATE INDEX IF NOT EXISTS tickets_owner ON tickets (guild_id, owner_id, status);
      CREATE UNIQUE INDEX IF NOT EXISTS tickets_channel ON tickets (channel_id) WHERE channel_id != '';
      CREATE TABLE IF NOT EXISTS warnings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        moderator_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS warnings_user ON warnings (guild_id, user_id);
    `);
  }

  // ---- settings ----
  getSettings(guildId: string): GuildSettings {
    const row = this.db.prepare("SELECT * FROM guild_settings WHERE guild_id = ?").get(guildId) as
      | GuildSettings
      | undefined;
    return (
      row ?? {
        guild_id: guildId,
        staff_role_id: null,
        ticket_category_id: null,
        log_channel_id: null,
        welcome_channel_id: null,
        auto_role_id: null,
      }
    );
  }

  setSetting(guildId: string, key: SettingKey, value: string | null): void {
    if (!SETTING_KEYS.includes(key)) throw new Error(`Unknown setting ${key}`);
    this.db.prepare("INSERT OR IGNORE INTO guild_settings (guild_id) VALUES (?)").run(guildId);
    this.db.prepare(`UPDATE guild_settings SET ${key} = ? WHERE guild_id = ?`).run(value, guildId);
  }

  // ---- tickets ----
  /** Reserves a ticket number; the channel id is attached once the channel exists. */
  createTicket(guildId: string, ownerId: string, topic: string): number {
    const res = this.db
      .prepare("INSERT INTO tickets (guild_id, owner_id, topic) VALUES (?, ?, ?)")
      .run(guildId, ownerId, topic);
    return Number(res.lastInsertRowid);
  }

  attachChannel(ticketId: number, channelId: string): void {
    this.db.prepare("UPDATE tickets SET channel_id = ? WHERE id = ?").run(channelId, ticketId);
  }

  deleteTicket(ticketId: number): void {
    this.db.prepare("DELETE FROM tickets WHERE id = ?").run(ticketId);
  }

  findOpenTicketByOwner(guildId: string, ownerId: string): Ticket | undefined {
    return this.db
      .prepare("SELECT * FROM tickets WHERE guild_id = ? AND owner_id = ? AND status = 'open' AND channel_id != ''")
      .get(guildId, ownerId) as Ticket | undefined;
  }

  findTicketByChannel(channelId: string): Ticket | undefined {
    return this.db.prepare("SELECT * FROM tickets WHERE channel_id = ?").get(channelId) as Ticket | undefined;
  }

  closeTicket(ticketId: number): void {
    this.db
      .prepare("UPDATE tickets SET status = 'closed', closed_at = datetime('now') WHERE id = ?")
      .run(ticketId);
  }

  // ---- warnings ----
  addWarning(guildId: string, userId: string, moderatorId: string, reason: string): number {
    this.db
      .prepare("INSERT INTO warnings (guild_id, user_id, moderator_id, reason) VALUES (?, ?, ?, ?)")
      .run(guildId, userId, moderatorId, reason);
    return this.countWarnings(guildId, userId);
  }

  countWarnings(guildId: string, userId: string): number {
    const row = this.db
      .prepare("SELECT COUNT(*) AS n FROM warnings WHERE guild_id = ? AND user_id = ?")
      .get(guildId, userId) as { n: number };
    return row.n;
  }

  listWarnings(guildId: string, userId: string, limit = 10): Warning[] {
    return this.db
      .prepare("SELECT * FROM warnings WHERE guild_id = ? AND user_id = ? ORDER BY id DESC LIMIT ?")
      .all(guildId, userId, limit) as Warning[];
  }

  clearWarnings(guildId: string, userId: string): number {
    const res = this.db.prepare("DELETE FROM warnings WHERE guild_id = ? AND user_id = ?").run(guildId, userId);
    return Number(res.changes);
  }
}
