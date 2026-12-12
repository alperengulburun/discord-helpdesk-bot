import { EmbedBuilder, type Message, type OmitPartialGroupDMChannel, type PartialMessage } from "discord.js";
import { sendLog } from "../lib/log.js";
import { COLORS, type Context } from "../lib/types.js";

type AnyMessage = OmitPartialGroupDMChannel<Message | PartialMessage>;

const clip = (text: string, max = 1000) => (text.length > max ? `${text.slice(0, max)}…` : text);

export async function onMessageDelete(message: AnyMessage, { store }: Context) {
  if (!message.guild || message.author?.bot) return;
  // Don't log deletes inside the log channel itself.
  if (message.channelId === store.getSettings(message.guild.id).log_channel_id) return;

  await sendLog(
    message.guild,
    store,
    new EmbedBuilder()
      .setColor(COLORS.danger)
      .setTitle("Message deleted")
      .addFields(
        { name: "Author", value: message.author ? `${message.author} (${message.author.tag})` : "Unknown", inline: true },
        { name: "Channel", value: `<#${message.channelId}>`, inline: true },
        { name: "Content", value: message.content ? clip(message.content) : "*not cached or no text*" },
      ),
  );
}

export async function onMessageUpdate(before: AnyMessage, after: AnyMessage, { store }: Context) {
  if (!after.guild || after.author?.bot) return;
  if (before.content === after.content || !before.content) return; // embed loads, uncached messages

  await sendLog(
    after.guild,
    store,
    new EmbedBuilder()
      .setColor(COLORS.warning)
      .setTitle("Message edited")
      .setURL(after.url)
      .addFields(
        { name: "Author", value: `${after.author} (${after.author?.tag})`, inline: true },
        { name: "Channel", value: `<#${after.channelId}>`, inline: true },
        { name: "Before", value: clip(before.content) },
        { name: "After", value: clip(after.content ?? "") || "*empty*" },
      ),
  );
}
