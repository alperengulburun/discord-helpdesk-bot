import { EmbedBuilder, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { formatDuration, MAX_TIMEOUT_MS, parseDuration } from "../lib/duration.js";
import { sendLog } from "../lib/log.js";
import { COLORS, type Command } from "../lib/types.js";

const data = new SlashCommandBuilder()
  .setName("timeout")
  .setDescription("Temporarily mute a member")
  .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
  .setContexts(InteractionContextType.Guild)
  .addUserOption((o) => o.setName("user").setDescription("Member").setRequired(true))
  .addStringOption((o) =>
    o.setName("duration").setDescription("e.g. 10m, 2h, 1d, 1h30m (use 0 to remove a timeout)").setRequired(true),
  )
  .addStringOption((o) => o.setName("reason").setDescription("Why").setMaxLength(500));

export const timeout: Command = {
  data,
  async execute(interaction, { store }) {
    const member = interaction.options.getMember("user");
    const rawDuration = interaction.options.getString("duration", true);
    const reason = interaction.options.getString("reason") ?? "No reason given";

    if (!member) {
      await interaction.reply({ content: "That user isn't in this server.", flags: MessageFlags.Ephemeral });
      return;
    }
    if (member.id === interaction.user.id) {
      await interaction.reply({ content: "You can't time yourself out.", flags: MessageFlags.Ephemeral });
      return;
    }
    if (!member.moderatable) {
      await interaction.reply({
        content: "I can't time out that member (they may be an admin or have a higher role than me).",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (
      interaction.member.roles.highest.position <= member.roles.highest.position &&
      interaction.guild.ownerId !== interaction.user.id
    ) {
      await interaction.reply({
        content: "You can only time out members whose highest role is below yours.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (rawDuration.trim() === "0") {
      await member.timeout(null, `${reason} — by ${interaction.user.tag}`);
      await interaction.reply(`🔊 Removed the timeout from ${member}.`);
      await sendLog(
        interaction.guild,
        store,
        new EmbedBuilder().setColor(COLORS.muted).setTitle("Timeout removed").setDescription(`${interaction.user} un-muted ${member}.`),
      );
      return;
    }

    const ms = parseDuration(rawDuration);
    if (!ms || ms > MAX_TIMEOUT_MS) {
      await interaction.reply({
        content: "Invalid duration. Use something like `10m`, `2h`, `1d` or `1h30m` (max 28 days).",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await member.timeout(ms, `${reason} — by ${interaction.user.tag}`);
    const until = Math.floor((Date.now() + ms) / 1000);

    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(COLORS.danger)
          .setDescription(`🔇 ${member} is timed out for **${formatDuration(ms)}** (until <t:${until}:t>).\n**Reason:** ${reason}`),
      ],
    });

    await sendLog(
      interaction.guild,
      store,
      new EmbedBuilder()
        .setColor(COLORS.danger)
        .setTitle("Member timed out")
        .addFields(
          { name: "Member", value: `${member} (${member.user.tag})`, inline: true },
          { name: "Moderator", value: `${interaction.user}`, inline: true },
          { name: "Duration", value: formatDuration(ms), inline: true },
          { name: "Reason", value: reason },
        ),
    );
  },
};
