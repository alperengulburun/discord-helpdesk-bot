import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { commands } from "../src/commands/index.ts";

// discord.js validates names, descriptions, lengths and option order when building the JSON,
// so this catches mistakes that would otherwise only fail when registering with Discord.
describe("slash command definitions", () => {
  for (const command of commands) {
    it(`/${command.data.name} builds valid JSON`, () => {
      const json = command.data.toJSON();
      assert.equal(json.name, command.data.name);
      assert.ok(json.description && json.description.length <= 100);
      assert.ok(json.default_member_permissions, "every command should be restricted to staff by default");
    });
  }

  it("has unique command names", () => {
    const names = commands.map((c) => c.data.name);
    assert.equal(new Set(names).size, names.length);
  });
});
