// Rules: dcce.aflame, dcce.stormcaller-elite, rr.damage, rr.modifiers (data/rules/entries.json). The Raid on the Grey Havens Nightmare's table pieces: no tracker, zone or held card, but two states the player must see on the cards (docs/scenarios/dream-chaser/raid-on-the-grey-havens.md, Table):
// the resources of Na'asiyah counted on Captain Sahir (904802:B:1) and where the excess damage of Elite Marauder goes (904805:A:1).
import { beforeAll, describe, expect, it } from "vitest";

import { loadPrinted } from "../../../test/harness/catalog.ts";
import { CODES, idOf, loadRaidWorld, raidTable, type RaidWorld } from "../../../test/scenarios/raid-on-the-grey-havens/scene.ts";
import { spawn } from "../../rules/core/zones.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { cardEffects } from "../cards/card-effects.ts";

let world: RaidWorld;
beforeAll(async () => {
  world = await loadRaidWorld();
  for (const [code, card] of await loadPrinted(["904802", "904805"])) world.cards.set(code, card);
});

const words = (made: ReturnType<typeof raidTable>, code: string): string[] => cardEffects(made.state, made.ctx, idOf(made.state, code)).flags.map((flag) => flag.word);

describe("Sahír's Advance (904802:B:1)", () => {
  it("says on Captain Sahír that Na'asiyah's resources count as his, and on Na'asiyah that they count on him too", () => {
    const made = raidTable(world, { staging: [{ code: CODES.sahir }, { code: CODES.naasiyah }] });
    const state = syncConstants(spawn(made.state, "904802", { zone: "questStage" }, "B").state, made.ctx);
    const staged = { ...made, state };
    expect(words(staged, CODES.sahir)).toContain("Counts Na'asiyah's resources as its own");
    expect(words(staged, CODES.naasiyah)).toContain("Its resources count on Captain Sahír too");
    expect(words(made, CODES.sahir)).not.toContain("Counts Na'asiyah's resources as its own");
  });
});

describe("Elite Marauder (904805:A:1)", () => {
  it("says on the card that its excess damage goes on an Aflame location", () => {
    const made = raidTable(world, { staging: ["904805"] });
    expect(words(made, "904805")).toContain("Excess damage goes on an Aflame location");
    expect(words(raidTable(world, { staging: [CODES.umbar] }), CODES.umbar)).not.toContain("Excess damage goes on an Aflame location");
  });
});
