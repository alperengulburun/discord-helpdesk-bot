import type { AttachmentBuilder, EmbedBuilder, Guild } from "discord.js";
import type { Store } from "../db.js";

/** Posts to the server's configured log channel. Silently skips if none is set or it is unreachable. */
export async function sendLog(
  guild: Guild,
  store: Store,
  embed: EmbedBuilder,
  files: AttachmentBuilder[] = [],
): Promise<void> {
  const { log_channel_id } = store.getSettings(guild.id);
  if (!log_channel_id) return;

  try {
    const channel = await guild.channels.fetch(log_channel_id);
    if (channel?.isTextBased()) {
      await channel.send({ embeds: [embed.setTimestamp()], files });
    }
  } catch (err) {
    console.warn(`[log] could not post to log channel in ${guild.name}:`, (err as Error).message);
  }
}
