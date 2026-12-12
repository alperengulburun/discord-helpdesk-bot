const UNITS: Record<string, number> = {
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

/** Discord's maximum timeout length is 28 days. */
export const MAX_TIMEOUT_MS = 28 * UNITS.d!;

/**
 * Parses durations like "30s", "10m", "2h", "1d" or combinations such as "1h30m".
 * Returns milliseconds, or null when the input is not a valid duration.
 */
export function parseDuration(input: string): number | null {
  const text = input.trim().toLowerCase().replace(/\s+/g, "");
  if (!/^(\d+[smhd])+$/.test(text)) return null;

  let total = 0;
  for (const [, amount, unit] of text.matchAll(/(\d+)([smhd])/g)) {
    total += Number(amount) * UNITS[unit!]!;
  }
  return total > 0 ? total : null;
}

/** Formats milliseconds as a short human string, e.g. 5400000 -> "1h 30m". */
export function formatDuration(ms: number): string {
  const parts: string[] = [];
  let rest = ms;
  for (const [unit, size] of [["d", UNITS.d!], ["h", UNITS.h!], ["m", UNITS.m!], ["s", UNITS.s!]] as const) {
    const n = Math.floor(rest / size);
    if (n > 0) {
      parts.push(`${n}${unit}`);
      rest -= n * size;
    }
  }
  return parts.join(" ") || "0s";
}
