import {
  ChannelType,
  EmbedBuilder,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from "discord.js";
import { sendLog } from "../lib/log.js";
import { COLORS, type Command } from "../lib/types.js";

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

const data = new SlashCommandBuilder()
  .setName("purge")
  .setDescription("Bulk-delete recent messages in this channel")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
  .setContexts(InteractionContextType.Guild)
  .addIntegerOption((o) =>
    o.setName("amount").setDescription("How many messages to check (1–100)").setMinValue(1).setMaxValue(100).setRequired(true),
  )
  .addUserOption((o) => o.setName("user").setDescription("Only delete messages from this user"));

export const purge: Command = {
  data,
  async execute(interaction, { store }) {
    const channel = interaction.channel;
    if (!channel || channel.type !== ChannelType.GuildText) {
      await interaction.reply({ content: "Use this in a text channel.", flags: MessageFlags.Ephemeral });
      return;
    }

    const amount = interaction.options.getInteger("amount", true);
    const user = interaction.options.getUser("user");

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const fetched = await channel.messages.fetch({ limit: amount });
    const cutoff = Date.now() - FOURTEEN_DAYS_MS;
    // Discord only allows bulk-deleting messages younger than 14 days.
    const toDelete = fetched.filter((m) => m.createdTimestamp > cutoff && (!user || m.author.id === user.id));

    const deleted = toDelete.size > 0 ? await channel.bulkDelete(toDelete, true) : null;
    const count = deleted?.size ?? 0;
    const skipped = fetched.filter((m) => m.createdTimestamp <= cutoff).size;

    await interaction.editReply(
      `🧹 Deleted **${count}** message${count === 1 ? "" : "s"}${user ? ` from ${user}` : ""}.` +
        (skipped ? `\n${skipped} message(s) were older than 14 days and can't be bulk-deleted.` : ""),
    );

    if (count > 0) {
      await sendLog(
        interaction.guild,
        store,
        new EmbedBuilder()
          .setColor(COLORS.muted)
          .setTitle("Messages purged")
          .setDescription(`${interaction.user} deleted ${count} message(s) in ${channel}${user ? ` from ${user}` : ""}.`),
      );
    }
  },
};
