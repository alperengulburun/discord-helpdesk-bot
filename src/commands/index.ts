import type { Command } from "../lib/types.js";
import { purge } from "./purge.js";
import { setup } from "./setup.js";
import { ticketPanel } from "./ticket-panel.js";
import { timeout } from "./timeout.js";
import { warn } from "./warn.js";

export const commands: Command[] = [setup, ticketPanel, warn, timeout, purge];

export const commandMap = new Map(commands.map((c) => [c.data.name, c]));
