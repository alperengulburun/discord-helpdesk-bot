export type TranscriptMessage = {
  authorTag: string;
  content: string;
  createdAt: Date;
  attachments: string[];
};

/**
 * Builds a plain-text transcript of a ticket channel.
 * Messages are sorted oldest-first, whatever order they were fetched in.
 */
export function buildTranscript(
  meta: { ticketId: number; channelName: string; openedBy: string; closedBy: string },
  messages: TranscriptMessage[],
): string {
  const sorted = [...messages].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  const header = [
    `Ticket #${meta.ticketId} — #${meta.channelName}`,
    `Opened by: ${meta.openedBy}`,
    `Closed by: ${meta.closedBy}`,
    `Messages: ${sorted.length}`,
    "=".repeat(48),
    "",
  ];

  const lines = sorted.map((m) => {
    const time = m.createdAt.toISOString().replace("T", " ").slice(0, 19);
    const files = m.attachments.length ? `\n    [attachments] ${m.attachments.join(", ")}` : "";
    const body = m.content || (m.attachments.length ? "" : "(no text)");
    return `[${time} UTC] ${m.authorTag}: ${body}${files}`;
  });

  return [...header, ...lines, ""].join("\n");
}

/** Makes a safe, readable channel name such as "ticket-0042-alex". */
export function ticketChannelName(ticketId: number, username: string): string {
  const slug =
    username
      .toLowerCase()
      .replace(/ı/g, "i") // Turkish dotless i has no decomposition
      .normalize("NFKD")
      .replace(/\p{M}+/gu, "") // drop accents: "ç" -> "c", "ğ" -> "g"
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 20) || "user";
  return `ticket-${String(ticketId).padStart(4, "0")}-${slug}`;
}
