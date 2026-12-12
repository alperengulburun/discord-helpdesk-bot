import type {
  ChatInputCommandInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from "discord.js";
import type { Store } from "../db.js";

export type Context = { store: Store };

export type Command = {
  data: { name: string; toJSON(): RESTPostAPIChatInputApplicationCommandsJSONBody };
  execute(interaction: ChatInputCommandInteraction<"cached">, ctx: Context): Promise<void>;
};

export const COLORS = {
  brand: 0x5865f2,
  success: 0x3ba55d,
  warning: 0xfaa61a,
  danger: 0xed4245,
  muted: 0x99aab5,
} as const;
