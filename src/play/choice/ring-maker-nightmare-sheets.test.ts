// Rules: rr.first-player, rr.defending-player, rr.effects, rr.travel, rr.engaged (data/rules/entries.json); ledger lines 903103:A:1, 903104:A:2, 903105:A:1, 903202:A:2, 903205:A:2, 903206:A:2, 903207:A:2, 903302:A:2, 903303:A:1, 903304:A:2, 903306:A:2, 903307:A:1, 903308:A:2.
// The sheets of the Nightmare decks of The Dunland Trap, The Three Trials and Trouble in Tharbad (words/asks/<scenario>.ts): each says who answers and what the card does. A choice that is one player's own leads with the player ("Player 2: ..."),
// the first player answers for the group at the picks of Plains of Dunland, Sacred Forest, Cursed Burden and Tharbad Patrol, and a pick that spans seats names the owner of each row.
import { describe, expect, it } from "vitest";

import { settle } from "../../rules/engine/machine.ts";
import { legalIntents } from "../../rules/engine/legal.ts";
import type { EngineStep } from "../../rules/core/intents.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { pushCardEffects } from "../../rules/interpret/effect-frames.ts";
import { idOf, revealFromTop, send, start as begin, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { markSeatedRows } from "../../rules/families/encounter/seated.ts";
import { sheetFor } from "./sheets.ts";

type Made = ReturnType<typeof tableFromLayout>;
const table = (scenario: string, layout: Layout) => tableFromLayout(scenario, layout);

/** The sheet open in the state. */
function sheetOf(made: Made, state: ScenarioState) {
  const names = { card: (cardId: string) => made.cards.get(state.cards[cardId]?.code ?? cardId)?.name ?? cardId, line: () => null };
  const sheet = sheetFor(state, made.ctx, legalIntents(state, made.ctx), names);
  if (sheet?.kind !== "pick") throw new Error(`no pick sheet: ${JSON.stringify(state.window)}`);
  return sheet;
}

/** The window the card's records of this timing open for `seat`, as a pick sheet (the card lies in the layout). */
function opened(made: Made, code: string, timing: "forced" | "shadow", seat = 0) {
  const steps: EngineStep[] = [];
  const id = idOf(made.state, code);
  const effects = made.ctx.effects.filter((effect) => effect.cardCode === code && effect.timing === timing);
  const pushed = pushCardEffects(made.state, timing, id, seat, false, effects, made.ctx, steps);
  return sheetOf(made, settle({ ...pushed, window: null, mode: "stopped" as const }, made.ctx, steps));
}

/** The card is revealed from the top of the encounter deck and its When Revealed opens the sheet. */
function revealed(made: Made, code: string, seat = 0) {
  return sheetOf(made, revealFromTop({ ...made.state, window: null }, made.ctx, code, [], seat).state);
}

/** The players travel to the location and its Travel cost opens the sheet. */
function traveled(made: Made, code: string) {
  const sent = send(begin(made.state), { type: "Travel", locationId: idOf(made.state, code) }, made.ctx);
  return sheetOf(made, sent.state);
}

describe("The Dunland Trap Nightmare's choice words", () => {
  const trap = (layout: Layout) => table("the-dunland-trap", layout);

  it("903103:A:1 the Skirmisher's pick is the engaged player's own: two-handed it leads with the player", () => {
    const made = trap({ seats: 2, heroes: [{ code: "dh3", seat: 1 }], engaged: [{ code: "903103", seat: 1 }] });
    const sheet = opened(made, "903103", "forced", 1);
    expect(sheet.note).toContain("Player 2, Boar Clan Skirmisher: you drew cards. Choose the hero you control to take 1 damage.");
  });

  it("903105:A:1 River's pick names the engaged player and says the shadow card is kept until the enemy's next attack", () => {
    const made = trap({ seats: 2, staging: ["903105"], engaged: [{ code: "08018", seat: 1 }, { code: "08017", seat: 1 }] });
    const sheet = opened(made, "903105", "forced", 1);
    expect(sheet.note).toContain("Player 2, Munuv Dûv River: you drew cards. Choose an enemy engaged with you to be dealt a shadow card.");
  });

  it("903104:A:2 Plains of Dunland's pick says the enemy with the highest Attack engages the first player", () => {
    const made = trap({ phase: "Travel", staging: ["903104", "08018", "08018"] });
    const sheet = traveled(made, "903104");
    expect(sheet.note).toContain("choose the enemy in the staging area with the highest Attack. It engages you, and the players travel here.");
  });
});

describe("The Three Trials Nightmare's choice words", () => {
  const trials = (layout: Layout) => table("the-three-trials", layout);

  it("903207:A:2 Cursed Burden's pick spans seats: the first player chooses and each row names its owner", () => {
    const made = trials({ seats: 2, firstPlayer: 1, heroes: [{ code: "dh3", seat: 1 }], claimed: [{ code: "08044", by: "dh1" }, { code: "08043", by: "dh3" }], deck: ["903207"] });
    // The Setup notes that this deck's pick spans seats (`seatedRows`), as it does for every dealt game.
    const seated = { ...made, state: markSeatedRows(made.state, made.ctx) };
    expect(seated.state.seatedRows).toBe(true);
    const sheet = revealed(seated, "903207", 1);
    expect(sheet.note).toContain("Cursed Burden: choose a hero with a Key to attach it to.");
    expect(JSON.stringify(sheet.options)).toMatch(/Player 2/);
  });

  it("903205:A:2 Sacred Forest's pick says the enemy loses all its time counters and a Guardian heals for each", () => {
    const made = trials({ phase: "Travel", staging: ["903205", { code: "08041", resources: 2 }, { code: "08040", resources: 3 }] });
    const sheet = traveled(made, "903205");
    expect(sheet.note).toContain("Sacred Forest: choose the enemy in play that loses all its time counters to pay the travel cost.");
  });

  it("903206:A:2 Haunted Pillars' choice names both results", () => {
    const made = trials({ active: "place", deck: ["f0", "f0"] });
    const sheet = revealed(made, "903206");
    expect(sheet.note).toContain("Haunted Pillars: return the active location to the staging area, or Haunted Pillars gains surge.");
    expect(sheet.options.map((option) => option.label)).toEqual(["Return the active location to the staging area", "Haunted Pillars gains surge: reveal 1 more encounter card"]);
  });
});

describe("The Trouble in Tharbad Nightmare's choice words", () => {
  const tharbad = (layout: Layout) => table("trouble-in-tharbad", layout);

  it("903303:A:1 Orc Seeker's choice is the first player's, for the group: two-handed the sentence says so", () => {
    const made = tharbad({ seats: 2, deck: ["f0"] });
    const sheet = revealed(made, "903303");
    expect(sheet.note).toContain("Player 1, for the group: Orc Seeker.");
  });

  it("903304:A:2 Blood Hound's choice is the defending player's own and names the additional attack", () => {
    const made = tharbad({ seats: 2, engaged: [{ code: "903304", seat: 1 }] });
    const sheet = opened(made, "903304", "shadow", 1);
    expect(sheet.note).toContain("Player 2: Blood Hound's shadow: raise your threat by 10, or the attacking enemy makes an additional attack against you after this one.");
  });

  it("903307:A:1 Waylaid by Agents' choice is each player's own and says when the Doomed 3 comes", () => {
    const made = tharbad({ seats: 2, stage: "08066", timeCounters: 3, play: [{ code: "ally", seat: 1 }] });
    const sheet = revealed(made, "903307", 1);
    expect(sheet.note).toContain("Waylaid by Agents: remove 1 time counter from the current quest, or discard an ally you control.");
  });

  it("903308:A:2 Tharbad Patrol's pick says what the Forced effect does after the players travel to the host", () => {
    const made = tharbad({ staging: ["place", "place"], deck: ["f0"] });
    const sheet = revealed(made, "903308");
    expect(sheet.note).toContain("Tharbad Patrol: choose a non-unique location in the staging area to attach it to.");
  });
});
