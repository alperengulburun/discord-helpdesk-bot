import { Client, Events, GatewayIntentBits, MessageFlags, type Interaction } from "discord.js";
import { commandMap } from "./commands/index.js";
import { Store } from "./db.js";
import { onMemberJoin, onMemberLeave } from "./events/members.js";
import { onMessageDelete, onMessageUpdate } from "./events/messages.js";
import type { Context } from "./lib/types.js";
import {
  handleCloseButton,
  handleOpenButton,
  handleOpenModal,
  TICKET_CLOSE_ID,
  TICKET_MODAL_ID,
  TICKET_OPEN_ID,
} from "./tickets.js";

const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error("Missing DISCORD_TOKEN. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

const ctx: Context = { store: new Store(process.env.DATABASE_PATH ?? "data/bot.db") };

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers, // privileged: welcome messages + auto role
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent, // privileged: message logs + ticket transcripts
  ],
});

client.once(Events.ClientReady, (c) => {
  console.log(`✅ Logged in as ${c.user.tag} — serving ${c.guilds.cache.size} server(s)`);
});

client.on(Events.InteractionCreate, async (interaction: Interaction) => {
  if (!interaction.inCachedGuild()) return;

  try {
    if (interaction.isChatInputCommand()) {
      const command = commandMap.get(interaction.commandName);
      if (command) await command.execute(interaction, ctx);
    } else if (interaction.isButton()) {
      if (interaction.customId === TICKET_OPEN_ID) await handleOpenButton(interaction, ctx);
      else if (interaction.customId === TICKET_CLOSE_ID) await handleCloseButton(interaction, ctx);
    } else if (interaction.isModalSubmit()) {
      if (interaction.customId === TICKET_MODAL_ID) await handleOpenModal(interaction, ctx);
    }
  } catch (err) {
    console.error(`[interaction] ${interaction.id} failed:`, err);
    if (!interaction.isRepliable()) return;
    const content = "Something went wrong while handling that. The error has been logged.";
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp({ content, flags: MessageFlags.Ephemeral }).catch(() => undefined);
    } else {
      await interaction.reply({ content, flags: MessageFlags.Ephemeral }).catch(() => undefined);
    }
  }
});

const safe =
  <A extends unknown[]>(name: string, fn: (...args: A) => Promise<void>) =>
  (...args: A) =>
    fn(...args).catch((err) => console.error(`[${name}]`, err));

client.on(Events.GuildMemberAdd, safe("member-join", (m) => onMemberJoin(m, ctx)));
client.on(Events.GuildMemberRemove, safe("member-leave", (m) => onMemberLeave(m, ctx)));
client.on(Events.MessageDelete, safe("message-delete", (m) => onMessageDelete(m, ctx)));
client.on(Events.MessageUpdate, safe("message-update", (a, b) => onMessageUpdate(a, b, ctx)));

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    console.log("Shutting down…");
    void client.destroy().finally(() => process.exit(0));
  });
}

try {
  await client.login(token);
} catch (err) {
  console.error("❌ Could not log in to Discord:", (err as Error).message);
  console.error("Check DISCORD_TOKEN in .env, and that the Server Members + Message Content intents are enabled.");
  process.exit(1);
}
