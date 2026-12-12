import { EmbedBuilder, type GuildMember, type PartialGuildMember } from "discord.js";
import { sendLog } from "../lib/log.js";
import { COLORS, type Context } from "../lib/types.js";

export async function onMemberJoin(member: GuildMember, { store }: Context) {
  const settings = store.getSettings(member.guild.id);

  if (settings.auto_role_id && !member.user.bot) {
    await member.roles.add(settings.auto_role_id, "Auto role on join").catch((err) => {
      console.warn(`[welcome] could not give auto role in ${member.guild.name}:`, err.message);
    });
  }

  if (settings.welcome_channel_id) {
    const channel = await member.guild.channels.fetch(settings.welcome_channel_id).catch(() => null);
    if (channel?.isTextBased()) {
      const embed = new EmbedBuilder()
        .setColor(COLORS.brand)
        .setAuthor({ name: member.guild.name, iconURL: member.guild.iconURL() ?? undefined })
        .setTitle(`Welcome, ${member.displayName}! 👋`)
        .setDescription(
          `Great to have you here, ${member}.\nYou're member **#${member.guild.memberCount}**. Say hi and have a look around!`,
        )
        .setThumbnail(member.user.displayAvatarURL({ size: 256 }));
      await channel.send({ embeds: [embed] }).catch(() => undefined);
    }
  }

  const accountAgeDays = Math.floor((Date.now() - member.user.createdTimestamp) / 86_400_000);
  await sendLog(
    member.guild,
    store,
    new EmbedBuilder()
      .setColor(COLORS.success)
      .setTitle("Member joined")
      .setDescription(`${member} (${member.user.tag})`)
      .addFields({
        name: "Account age",
        value: accountAgeDays < 7 ? `⚠️ ${accountAgeDays} day(s) — new account` : `${accountAgeDays} days`,
      }),
  );
}

export async function onMemberLeave(member: GuildMember | PartialGuildMember, { store }: Context) {
  await sendLog(
    member.guild,
    store,
    new EmbedBuilder()
      .setColor(COLORS.muted)
      .setTitle("Member left")
      .setDescription(`<@${member.id}> (${member.user?.tag ?? member.id})`),
  );
}
