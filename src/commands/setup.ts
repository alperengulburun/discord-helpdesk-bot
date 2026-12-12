import { ChannelType, EmbedBuilder, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import type { SettingKey } from "../db.js";
import { COLORS, type Command } from "../lib/types.js";

const data = new SlashCommandBuilder()
  .setName("setup")
  .setDescription("Configure the bot for this server")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setContexts(InteractionContextType.Guild)
  .addSubcommand((s) =>
    s
      .setName("staff-role")
      .setDescription("Role that can see and close tickets")
      .addRoleOption((o) => o.setName("role").setDescription("Staff role").setRequired(true)),
  )
  .addSubcommand((s) =>
    s
      .setName("ticket-category")
      .setDescription("Category where new ticket channels are created")
      .addChannelOption((o) =>
        o
          .setName("category")
          .setDescription("Category")
          .addChannelTypes(ChannelType.GuildCategory)
          .setRequired(true),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName("log-channel")
      .setDescription("Channel for moderation logs and ticket transcripts")
      .addChannelOption((o) =>
        o.setName("channel").setDescription("Log channel").addChannelTypes(ChannelType.GuildText).setRequired(true),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName("welcome-channel")
      .setDescription("Channel where new members are welcomed (leave empty to turn off)")
      .addChannelOption((o) =>
        o.setName("channel").setDescription("Welcome channel").addChannelTypes(ChannelType.GuildText),
      ),
  )
  .addSubcommand((s) =>
    s
      .setName("auto-role")
      .setDescription("Role given to every new member (leave empty to turn off)")
      .addRoleOption((o) => o.setName("role").setDescription("Auto role")),
  )
  .addSubcommand((s) => s.setName("view").setDescription("Show the current configuration"));

const SUBCOMMAND_TO_KEY: Record<string, { key: SettingKey; option: string }> = {
  "staff-role": { key: "staff_role_id", option: "role" },
  "ticket-category": { key: "ticket_category_id", option: "category" },
  "log-channel": { key: "log_channel_id", option: "channel" },
  "welcome-channel": { key: "welcome_channel_id", option: "channel" },
  "auto-role": { key: "auto_role_id", option: "role" },
};

const show = (id: string | null, kind: "role" | "channel") =>
  id ? (kind === "role" ? `<@&${id}>` : `<#${id}>`) : "*not set*";

export const setup: Command = {
  data,
  async execute(interaction, { store }) {
    const sub = interaction.options.getSubcommand();

    if (sub === "view") {
      const s = store.getSettings(interaction.guildId);
      const embed = new EmbedBuilder()
        .setColor(COLORS.brand)
        .setTitle("Server configuration")
        .addFields(
          { name: "Staff role", value: show(s.staff_role_id, "role"), inline: true },
          { name: "Ticket category", value: show(s.ticket_category_id, "channel"), inline: true },
          { name: "Log channel", value: show(s.log_channel_id, "channel"), inline: true },
          { name: "Welcome channel", value: show(s.welcome_channel_id, "channel"), inline: true },
          { name: "Auto role", value: show(s.auto_role_id, "role"), inline: true },
        );
      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      return;
    }

    const target = SUBCOMMAND_TO_KEY[sub];
    if (!target) return;

    if (sub === "auto-role") {
      const role = interaction.options.getRole("role");
      const me = interaction.guild.members.me;
      if (role && me && role.position >= me.roles.highest.position) {
        await interaction.reply({
          content: "I can't give that role: it is above my own highest role. Move my role higher first.",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
    }

    const value =
      target.option === "role"
        ? (interaction.options.getRole(target.option)?.id ?? null)
        : (interaction.options.getChannel(target.option)?.id ?? null);

    store.setSetting(interaction.guildId, target.key, value);
    await interaction.reply({
      content: value ? `✅ Saved **${sub}**.` : `✅ **${sub}** turned off.`,
      flags: MessageFlags.Ephemeral,
    });
  },
};
