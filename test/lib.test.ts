import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatDuration, MAX_TIMEOUT_MS, parseDuration } from "../src/lib/duration.ts";
import { buildTranscript, ticketChannelName } from "../src/lib/transcript.ts";

describe("parseDuration", () => {
  it("parses single units", () => {
    assert.equal(parseDuration("30s"), 30_000);
    assert.equal(parseDuration("10m"), 600_000);
    assert.equal(parseDuration("2h"), 7_200_000);
    assert.equal(parseDuration("1d"), 86_400_000);
  });

  it("parses combinations, spaces and capitals", () => {
    assert.equal(parseDuration("1h30m"), 5_400_000);
    assert.equal(parseDuration(" 1H 30M "), 5_400_000);
  });

  it("rejects invalid input", () => {
    for (const bad of ["", "10", "abc", "10x", "-5m", "1.5h", "0m"]) {
      assert.equal(parseDuration(bad), null, `expected null for "${bad}"`);
    }
  });

  it("knows the 28-day Discord limit", () => {
    assert.equal(parseDuration("28d"), MAX_TIMEOUT_MS);
    assert.ok(parseDuration("29d")! > MAX_TIMEOUT_MS);
  });
});

describe("formatDuration", () => {
  it("formats readable strings", () => {
    assert.equal(formatDuration(5_400_000), "1h 30m");
    assert.equal(formatDuration(90_061_000), "1d 1h 1m 1s");
    assert.equal(formatDuration(0), "0s");
  });
});

describe("ticketChannelName", () => {
  it("pads the id and slugifies the username", () => {
    assert.equal(ticketChannelName(42, "Alex_The.Great"), "ticket-0042-alex-the-great");
    assert.equal(ticketChannelName(7, "Çağrı"), "ticket-0007-cagri");
    assert.equal(ticketChannelName(8, "José Müller"), "ticket-0008-jose-muller");
    assert.equal(ticketChannelName(12345, "✨✨"), "ticket-12345-user");
  });
});

describe("buildTranscript", () => {
  it("sorts messages oldest-first and includes attachments", () => {
    const text = buildTranscript(
      { ticketId: 3, channelName: "ticket-0003-sam", openedBy: "sam", closedBy: "mod" },
      [
        { authorTag: "mod", content: "Fixed!", createdAt: new Date("2026-01-01T10:05:00Z"), attachments: [] },
        {
          authorTag: "sam",
          content: "My role is missing",
          createdAt: new Date("2026-01-01T10:00:00Z"),
          attachments: ["https://cdn.example/receipt.png"],
        },
      ],
    );
    const sam = text.indexOf("sam: My role is missing");
    const mod = text.indexOf("mod: Fixed!");
    assert.ok(sam > 0 && mod > sam, "messages should be in chronological order");
    assert.match(text, /Ticket #3/);
    assert.match(text, /Messages: 2/);
    assert.match(text, /\[attachments\] https:\/\/cdn\.example\/receipt\.png/);
  });
});
