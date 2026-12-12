import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { Store } from "../src/db.ts";

let store: Store;
beforeEach(() => {
  store = new Store(":memory:");
});

describe("settings", () => {
  it("returns empty defaults for a new server", () => {
    const s = store.getSettings("g1");
    assert.equal(s.staff_role_id, null);
    assert.equal(s.log_channel_id, null);
  });

  it("saves and clears settings per server", () => {
    store.setSetting("g1", "staff_role_id", "r1");
    store.setSetting("g1", "log_channel_id", "c1");
    store.setSetting("g2", "staff_role_id", "r2");
    assert.equal(store.getSettings("g1").staff_role_id, "r1");
    assert.equal(store.getSettings("g1").log_channel_id, "c1");
    assert.equal(store.getSettings("g2").staff_role_id, "r2");

    store.setSetting("g1", "log_channel_id", null);
    assert.equal(store.getSettings("g1").log_channel_id, null);
  });

  it("refuses unknown setting keys", () => {
    // @ts-expect-error testing a runtime guard
    assert.throws(() => store.setSetting("g1", "guild_id; DROP TABLE tickets", "x"));
  });
});

describe("tickets", () => {
  it("tracks the open ticket for a user until it is closed", () => {
    const id = store.createTicket("g1", "u1", "help");
    // Not "open" for duplicate checks until a channel exists
    assert.equal(store.findOpenTicketByOwner("g1", "u1"), undefined);

    store.attachChannel(id, "ch1");
    assert.equal(store.findOpenTicketByOwner("g1", "u1")?.id, id);
    assert.equal(store.findTicketByChannel("ch1")?.topic, "help");

    store.closeTicket(id);
    assert.equal(store.findOpenTicketByOwner("g1", "u1"), undefined);
    assert.equal(store.findTicketByChannel("ch1")?.status, "closed");
  });

  it("removes a ticket whose channel could not be created", () => {
    const id = store.createTicket("g1", "u1", "help");
    store.deleteTicket(id);
    assert.equal(store.findOpenTicketByOwner("g1", "u1"), undefined);
  });

  it("gives tickets increasing numbers", () => {
    const a = store.createTicket("g1", "u1", "a");
    const b = store.createTicket("g1", "u2", "b");
    assert.ok(b > a);
  });
});

describe("warnings", () => {
  it("adds, counts, lists newest-first and clears", () => {
    assert.equal(store.addWarning("g1", "u1", "m1", "spam"), 1);
    assert.equal(store.addWarning("g1", "u1", "m1", "insults"), 2);
    store.addWarning("g2", "u1", "m1", "other server");

    assert.equal(store.countWarnings("g1", "u1"), 2);
    assert.deepEqual(
      store.listWarnings("g1", "u1").map((w) => w.reason),
      ["insults", "spam"],
    );

    assert.equal(store.clearWarnings("g1", "u1"), 2);
    assert.equal(store.countWarnings("g1", "u1"), 0);
    assert.equal(store.countWarnings("g2", "u1"), 1);
  });
});
