import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type Message,
  type ModalSubmitInteraction,
  type TextChannel,
} from "discord.js";
import { sendLog } from "./lib/log.js";
import { buildTranscript, ticketChannelName, type TranscriptMessage } from "./lib/transcript.js";
import { COLORS, type Context } from "./lib/types.js";

export const TICKET_OPEN_ID = "ticket:open";
export const TICKET_MODAL_ID = "ticket:modal";
export const TICKET_CLOSE_ID = "ticket:close";

const TOPIC_INPUT_ID = "topic";
const CLOSE_DELAY_MS = 5_000;
const MAX_TRANSCRIPT_MESSAGES = 1_000;

/** Step 1: the user clicked "Open a ticket" — ask what it is about. */
export async function handleOpenButton(interaction: ButtonInteraction<"cached">, { store }: Context) {
  const existing = store.findOpenTicketByOwner(interaction.guildId, interaction.user.id);
  if (existing) {
    await interaction.reply({
      content: `You already have an open ticket: <#${existing.channel_id}>`,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const modal = new ModalBuilder()
    .setCustomId(TICKET_MODAL_ID)
    .setTitle("Open a ticket")
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId(TOPIC_INPUT_ID)
          .setLabel("What do you need help with?")
          .setStyle(TextInputStyle.Paragraph)
          .setPlaceholder("e.g. I didn't receive my role after purchasing")
          .setMinLength(5)
          .setMaxLength(500)
          .setRequired(true),
      ),
    );

  await interaction.showModal(modal);
}

/** Step 2: the modal was submitted — create the private ticket channel. */
export async function handleOpenModal(interaction: ModalSubmitInteraction<"cached">, { store }: Context) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const { guild, user } = interaction;
  const settings = store.getSettings(guild.id);
  if (!settings.staff_role_id) {
    await interaction.editReply("Tickets aren't set up yet. Please ask an admin to run `/setup staff-role`.");
    return;
  }

  // Re-check: two quick clicks could otherwise open two tickets.
  const existing = store.findOpenTicketByOwner(guild.id, user.id);
  if (existing) {
    await interaction.editReply(`You already have an open ticket: <#${existing.channel_id}>`);
    return;
  }

  const topic = interaction.fields.getTextInputValue(TOPIC_INPUT_ID).trim();
  const ticketId = store.createTicket(guild.id, user.id, topic);

  let channel: TextChannel;
  try {
    channel = await guild.channels.create({
      name: ticketChannelName(ticketId, user.username),
      type: ChannelType.GuildText,
      parent: settings.ticket_category_id ?? undefined,
      topic: `Ticket #${ticketId} by ${user.tag}: ${topic.slice(0, 900)}`,
      permissionOverwrites: [
        { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
          id: user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
          ],
        },
        {
          id: settings.staff_role_id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.ManageMessages,
          ],
        },
        {
          id: interaction.client.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageChannels,
          ],
        },
      ],
    });
  } catch (err) {
    store.deleteTicket(ticketId);
    console.error("[tickets] failed to create channel:", err);
    await interaction.editReply(
      "I couldn't create the ticket channel. Please ask an admin to check that I have the **Manage Channels** permission.",
    );
    return;
  }

  store.attachChannel(ticketId, channel.id);

  const embed = new EmbedBuilder()
    .setColor(COLORS.brand)
    .setTitle(`Ticket #${ticketId}`)
    .setDescription(`Thanks ${user}! A team member will be with you shortly.\n\n**Topic**\n${topic}`)
    .setFooter({ text: "Click 'Close ticket' when your issue is solved." });

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(TICKET_CLOSE_ID).setLabel("Close ticket").setEmoji("🔒").setStyle(ButtonStyle.Danger),
  );

  await channel.send({
    content: `${user} <@&${settings.staff_role_id}>`,
    embeds: [embed],
    components: [row],
    allowedMentions: { users: [user.id], roles: [settings.staff_role_id] },
  });

  await interaction.editReply(`✅ Your ticket is open: ${channel}`);

  await sendLog(
    guild,
    store,
    new EmbedBuilder()
      .setColor(COLORS.success)
      .setTitle("Ticket opened")
      .addFields(
        { name: "Ticket", value: `#${ticketId} · ${channel}`, inline: true },
        { name: "By", value: `${user} (${user.tag})`, inline: true },
        { name: "Topic", value: topic.slice(0, 1024) },
      ),
  );
}

/** Step 3: someone clicked "Close ticket" — save a transcript, log it and delete the channel. */
export async function handleCloseButton(interaction: ButtonInteraction<"cached">, { store }: Context) {
  const ticket = store.findTicketByChannel(interaction.channelId);
  if (!ticket || ticket.status !== "open") {
    await interaction.reply({ content: "This ticket is already closed.", flags: MessageFlags.Ephemeral });
    return;
  }

  const settings = store.getSettings(interaction.guildId);
  const isOwner = interaction.user.id === ticket.owner_id;
  const isStaff =
    (settings.staff_role_id && interaction.member.roles.cache.has(settings.staff_role_id)) ||
    interaction.member.permissions.has(PermissionFlagsBits.ManageChannels);

  if (!isOwner && !isStaff) {
    await interaction.reply({ content: "Only the ticket owner or staff can close this.", flags: MessageFlags.Ephemeral });
    return;
  }

  store.closeTicket(ticket.id);
  await interaction.reply(`🔒 Ticket closed by ${interaction.user}. This channel will be deleted in a few seconds.`);

  const channel = interaction.channel;
  if (!channel || channel.type !== ChannelType.GuildText) return;

  const messages = await fetchAllMessages(channel);
  const owner = await interaction.client.users.fetch(ticket.owner_id).catch(() => null);

  const transcript = buildTranscript(
    {
      ticketId: ticket.id,
      channelName: channel.name,
      openedBy: owner?.tag ?? ticket.owner_id,
      closedBy: interaction.user.tag,
    },
    messages.map(
      (m): TranscriptMessage => ({
        authorTag: m.author.tag,
        content: m.content || m.embeds.map((e) => e.description ?? e.title ?? "").join(" ").trim(),
        createdAt: m.createdAt,
        attachments: [...m.attachments.values()].map((a) => a.url),
      }),
    ),
  );

  const file = new AttachmentBuilder(Buffer.from(transcript, "utf8"), { name: `ticket-${ticket.id}.txt` });

  await sendLog(
    interaction.guild,
    store,
    new EmbedBuilder()
      .setColor(COLORS.muted)
      .setTitle("Ticket closed")
      .addFields(
        { name: "Ticket", value: `#${ticket.id} · ${channel.name}`, inline: true },
        { name: "Opened by", value: `<@${ticket.owner_id}>`, inline: true },
        { name: "Closed by", value: `${interaction.user}`, inline: true },
        { name: "Messages", value: String(messages.length), inline: true },
      ),
    [file],
  );

  setTimeout(() => {
    channel.delete(`Ticket #${ticket.id} closed by ${interaction.user.tag}`).catch((err) => {
      console.error("[tickets] failed to delete channel:", err);
    });
  }, CLOSE_DELAY_MS);
}

async function fetchAllMessages(channel: TextChannel): Promise<Message[]> {
  const all: Message[] = [];
  let before: string | undefined;
  while (all.length < MAX_TRANSCRIPT_MESSAGES) {
    const batch = await channel.messages.fetch({ limit: 100, before });
    if (batch.size === 0) break;
    all.push(...batch.values());
    before = batch.last()?.id;
    if (batch.size < 100) break;
  }
  return all;
}
