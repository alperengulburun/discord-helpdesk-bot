import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from "discord.js";
import { COLORS, type Command } from "../lib/types.js";
import { TICKET_OPEN_ID } from "../tickets.js";

const data = new SlashCommandBuilder()
  .setName("ticket-panel")
  .setDescription("Post the 'Open a ticket' panel in a channel")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setContexts(InteractionContextType.Guild)
  .addChannelOption((o) =>
    o.setName("channel").setDescription("Where to post it (default: here)").addChannelTypes(ChannelType.GuildText),
  )
  .addStringOption((o) =>
    o.setName("title").setDescription("Panel title").setMaxLength(100),
  )
  .addStringOption((o) =>
    o.setName("description").setDescription("Panel text").setMaxLength(1000),
  );

export const ticketPanel: Command = {
  data,
  async execute(interaction, { store }) {
    const settings = store.getSettings(interaction.guildId);
    if (!settings.staff_role_id) {
      await interaction.reply({
        content: "Set a staff role first with `/setup staff-role`, so tickets are visible to your team.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const channel = interaction.options.getChannel("channel", false, [ChannelType.GuildText]) ?? interaction.channel;
    if (!channel?.isTextBased() || channel.isDMBased()) {
      await interaction.reply({ content: "I can't post in that channel.", flags: MessageFlags.Ephemeral });
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(COLORS.brand)
      .setTitle(interaction.options.getString("title") ?? "Need help? Open a ticket")
      .setDescription(
        interaction.options.getString("description") ??
          "Click the button below and tell us briefly what's going on.\nA private channel will open where only you and our staff can talk.",
      )
      .setFooter({ text: interaction.guild.name });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId(TICKET_OPEN_ID).setLabel("Open a ticket").setEmoji("🎫").setStyle(ButtonStyle.Primary),
    );

    await channel.send({ embeds: [embed], components: [row] });
    await interaction.reply({ content: `✅ Ticket panel posted in ${channel}.`, flags: MessageFlags.Ephemeral });
  },
};
