import { EmbedBuilder, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { sendLog } from "../lib/log.js";
import { COLORS, type Command } from "../lib/types.js";

const data = new SlashCommandBuilder()
  .setName("warn")
  .setDescription("Warn members and review their warning history")
  .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
  .setContexts(InteractionContextType.Guild)
  .addSubcommand((s) =>
    s
      .setName("add")
      .setDescription("Give a member a warning")
      .addUserOption((o) => o.setName("user").setDescription("Member to warn").setRequired(true))
      .addStringOption((o) => o.setName("reason").setDescription("Why").setRequired(true).setMaxLength(500)),
  )
  .addSubcommand((s) =>
    s
      .setName("list")
      .setDescription("Show a member's warnings")
      .addUserOption((o) => o.setName("user").setDescription("Member").setRequired(true)),
  )
  .addSubcommand((s) =>
    s
      .setName("clear")
      .setDescription("Remove all warnings of a member")
      .addUserOption((o) => o.setName("user").setDescription("Member").setRequired(true)),
  );

export const warn: Command = {
  data,
  async execute(interaction, { store }) {
    const sub = interaction.options.getSubcommand();
    const user = interaction.options.getUser("user", true);
    const guildId = interaction.guildId;

    if (sub === "add") {
      if (user.bot) {
        await interaction.reply({ content: "Bots can't be warned.", flags: MessageFlags.Ephemeral });
        return;
      }
      const reason = interaction.options.getString("reason", true);
      const total = store.addWarning(guildId, user.id, interaction.user.id, reason);

      // Let the member know; DMs may be closed, which is fine.
      const dmSent = await user
        .send(`⚠️ You received a warning in **${interaction.guild.name}**.\n**Reason:** ${reason}`)
        .then(() => true)
        .catch(() => false);

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(COLORS.warning)
            .setDescription(
              `⚠️ ${user} has been warned (**${total}** total).\n**Reason:** ${reason}${dmSent ? "" : "\n*Could not DM the member.*"}`,
            ),
        ],
      });

      await sendLog(
        interaction.guild,
        store,
        new EmbedBuilder()
          .setColor(COLORS.warning)
          .setTitle("Member warned")
          .addFields(
            { name: "Member", value: `${user} (${user.tag})`, inline: true },
            { name: "Moderator", value: `${interaction.user}`, inline: true },
            { name: "Total warnings", value: String(total), inline: true },
            { name: "Reason", value: reason },
          ),
      );
      return;
    }

    if (sub === "list") {
      const warnings = store.listWarnings(guildId, user.id);
      const total = store.countWarnings(guildId, user.id);
      const embed = new EmbedBuilder()
        .setColor(COLORS.brand)
        .setTitle(`Warnings for ${user.tag}`)
        .setThumbnail(user.displayAvatarURL())
        .setDescription(
          warnings.length
            ? warnings
                .map((w) => {
                  const ts = Math.floor(new Date(`${w.created_at}Z`).getTime() / 1000);
                  return `**#${w.id}** · <t:${ts}:R> by <@${w.moderator_id}>\n${w.reason}`;
                })
                .join("\n\n")
            : "No warnings. 🎉",
        )
        .setFooter({ text: total > warnings.length ? `Showing latest ${warnings.length} of ${total}` : `${total} total` });
      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      return;
    }

    if (sub === "clear") {
      const removed = store.clearWarnings(guildId, user.id);
      await interaction.reply({
        content: `🧹 Removed ${removed} warning${removed === 1 ? "" : "s"} from ${user}.`,
        flags: MessageFlags.Ephemeral,
      });
      if (removed > 0) {
        await sendLog(
          interaction.guild,
          store,
          new EmbedBuilder()
            .setColor(COLORS.muted)
            .setTitle("Warnings cleared")
            .setDescription(`${interaction.user} cleared ${removed} warning(s) from ${user} (${user.tag}).`),
        );
      }
    }
  },
};
