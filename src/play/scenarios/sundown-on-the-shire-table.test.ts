// Rules: rr.forced, rr.quest-advancement, alep.wolf-deck (data/rules/entries.json); ledger lines 307063:A:3, 307065:A:2, 307065:B:1, 307066:A:1, 307072:A:1, 307078:A:1, 307099:A:1, 307101:B:1, 307102:B:1.
// What the table says of Sundown on the Shire's pieces: the Time, Hunt and Reveals dials, the Engaged chip of Packleader and Bloodfeather, and the words of its choices. The engine decided each; nothing here changes one.
import { describe, expect, it } from "vitest";

import { idOf, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { screens } from "../../../test/scenarios/sundown-on-the-shire/screens.ts";
import { seatedLabel } from "../choice/sheet-parts.ts";
import { sheetFor } from "../choice/sheets.ts";
import { spawn } from "../../rules/core/zones.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { settle } from "../../rules/engine/machine.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { startReveal } from "../../rules/windows/frames.ts";
import { consideredChip } from "../readouts/haradrim/serpent.ts";
import { dialTap } from "../readouts/dials.ts";
import { huntWords } from "../readouts/fell-summer/sundown.ts";
import { readoutFor } from "../readouts/readout.ts";
import { scenarioDials } from "../readouts/scenario-dials.ts";
import { secondPilesOf } from "../store/pile-ids.ts";
import { pickWords } from "../words/choice.ts";
import { asksPick } from "../words/asks.ts";
import { ASKS } from "../words/asks/sundown-on-the-shire.ts";
import { EFFECTS } from "../../effects/index.ts";
import type { Instruction } from "../../catalog/boundary.ts";

const ID = "sundown-on-the-shire";
const built = (layout: Layout) => tableFromLayout(ID, { phase: "Quest", ...layout });
type Made = ReturnType<typeof built>;
const nameOf = (made: Made) => (code: string) => made.cards.get(code)?.name ?? code;
const dial = (made: Made, id: string) => scenarioDials(made.state, made.ctx, nameOf(made)).find((one) => one.id === id);
const names = (made: Made) => ({ card: (id: string) => nameOf(made)(made.state.cards[id]?.code ?? id), code: nameOf(made), line: () => null });

describe("the Time dial (307065, 307066)", () => {
  it("names the face in play and counts its tokens", () => {
    expect(dial(built({ stage: "307099", staging: ["307065"] }), "sundown-time")).toMatchObject({ label: "Time", word: "Morn" });
    expect(dial(built({ stage: "307100", staging: [{ code: "307065", upgraded: true, resources: 1 }] }), "sundown-time")).toMatchObject({ label: "Midday", value: 1, limit: 3 });
    expect(dial(built({ stage: "307100", staging: [{ code: "307066", upgraded: true }] }), "sundown-time")).toMatchObject({ label: "Time", word: "Night" });
  });

  it("warns one token before Night, as a loss on stage 1B alone", () => {
    const losing = dial(built({ stage: "307099", staging: [{ code: "307066", resources: 2 }] }), "sundown-time");
    expect(losing).toMatchObject({ warms: true, warn: { level: "critical" } });
    expect(losing?.warn?.words).toContain("the players lose");
    expect(dial(built({ stage: "307100", staging: [{ code: "307066", resources: 2 }] }), "sundown-time")?.warn?.level).toBe("near");
    expect(dial(built({ stage: "307099", staging: [{ code: "307066", resources: 1 }] }), "sundown-time")?.warn).toBeUndefined();
  });
});

describe("the Hunt and Reveals dials", () => {
  it("307063:A:3 counts the quest phase's progress against 5 for each player while Packleader is in the staging area", () => {
    expect(dial(built({ stage: "307101", seats: 2, staging: ["307063"] }), "sundown-hunt")).toMatchObject({ value: 0, limit: 10, goal: true });
    expect(dial(built({ stage: "307101", staging: ["307065"] }), "sundown-hunt")).toBeUndefined();
  });

  it("307063:A:3 opens a panel, and the quest readout says the progress Packleader needs", () => {
    const made = built({ stage: "307101", seats: 2, staging: ["307063"] });
    const hunted = dial(made, "sundown-hunt")!;
    expect(dialTap(hunted)).toBe("panel");
    expect(hunted.said).toContain("With less at its end, Packleader attacks each player.");
    const result = (mode: "questCommit" | "staging") => readoutFor({ ...made.state, mode }, made.ctx, null, null, nameOf(made))?.result;
    expect(result("questCommit")).toMatch(/^Packleader needs 10 progress\. Staging reveals/);
    expect(result("staging")).toContain("; Packleader needs 10 progress");
    expect(huntWords(made.state, made.ctx, 30)).toBeNull();
    expect(huntWords(built({ stage: "307101", staging: ["307065"] }).state, made.ctx, 0)).toBeNull();
  });

  it("307102:B:1 says a reveal comes from the Wolf deck, on stage 4B only", () => {
    const fourth = dial(built({ stage: "307102", piles: { wolfDeck: ["307035", "307036"] } }), "sundown-reveals");
    expect(fourth).toMatchObject({ word: "Wolf", value: 2 });
    expect(fourth?.note).toContain("While stage 4 is in play");
    expect(dial(built({ stage: "307101", piles: { wolfDeck: ["307035"] } }), "sundown-reveals")).toBeUndefined();
  });
});

describe("the pieces on the table", () => {
  it("307101:B:1 and 307072:A:1 chip the staged enemies considered engaged", () => {
    const made = built({ stage: "307101", seats: 2, staging: ["307063", "307072"] });
    expect(consideredChip(made.state, idOf(made.state, "307063"))?.chip).toBe("Engaged P1");
    expect(consideredChip(made.state, idOf(made.state, "307072"))?.chip).toBe("Engaged · All");
  });

  it("307079:A:1 names the player on each engaged Wolf of a pick that spans both", () => {
    const made = built({ stage: "307101", seats: 2, engaged: [{ code: "307036", seat: 0 }, { code: "307035", seat: 1 }] });
    const wolves = [idOf(made.state, "307036"), idOf(made.state, "307035")];
    // The scenario's Setup record says its picks span seats (seatedRows); the table reads that and never the scenario.
    expect(made.state.seatedRows).toBe(true);
    expect(wolves.map((id) => seatedLabel(made.state, made.ctx, names(made), id, wolves))).toEqual(["Scout Wolf · engaged with Player 1", "Savage Pup · engaged with Player 2"]);
  });

  it("alep.wolf-deck draws the Wolf deck and its discard pile", () => {
    expect(secondPilesOf(built({ stage: "307099", piles: { wolfDeck: ["307035"] } }).state)).toEqual(["wolfDeck", "wolfDiscard"]);
  });

  it("every moment builds", () => {
    for (const moment of screens) expect(() => tableFromLayout(ID, moment.layout)).not.toThrow();
  });
});

describe("the words of the choices", () => {
  const ask = (made: Made, id: string, path: number[], options: string[]) => {
    let instructions: readonly Instruction[] = EFFECTS.find((effect) => effect.id === id)!.instructions;
    let instruction: Instruction | undefined;
    for (const index of path) {
      instruction = instructions[index];
      instructions = instruction && "instructions" in instruction ? (instruction.instructions as Instruction[]) : [];
    }
    return asksPick({ game: made.state, ctx: made.ctx, names: names(made), instruction: instruction!, effectId: id, source: null, options }, ASKS);
  };

  it("307078:A:1 warns on the row whose damage loses the game, and on no other", () => {
    const made = built({ stage: "307099", claimed: [{ code: "307067" }] });
    const pig = idOf(made.state, "307067");
    const hurt = { ...made.state, cards: { ...made.state.cards, [pig]: { ...made.state.cards[pig]!, damage: 1 } } };
    const said = ask({ ...made, state: hurt }, "307078:whenRevealed:1", [0, 0], [pig, idOf(made.state, "dh1")]);
    expect(said?.cautions).toEqual({ [pig]: "Tap again: Pig is destroyed and the game is lost" });
  });

  it("307071:A:1 warns when the damage to Duchess destroys her hero", () => {
    const made = built({ stage: "307099", claimed: [{ code: "307071", by: "dh1" }] });
    const hero = idOf(made.state, "dh1");
    const duchess = idOf(made.state, "307071");
    const health = made.cards.get("dh1")!.health!;
    const hurt = { ...made.state, cards: { ...made.state.cards, [hero]: { ...made.state.cards[hero]!, damage: health - 1 } } };
    const said = ask({ ...made, state: hurt }, "307077:shadow:1", [0], [duchess]);
    expect(said?.cautions).toEqual({ [duchess]: "Tap again: her hero is destroyed, Duchess leaves play and the game is lost" });
  });

  it("alep.wolf-deck warns on a Chicken's row when the reveal that replaces an encounter reveal finds both Wolf piles empty", () => {
    const made = built({ stage: "307102", claimed: [{ code: "307067" }] });
    const spawned = spawn(syncConstants({ ...made.state, window: null }, made.ctx), "f0", { zone: "encounterDeck" }, "down");
    const steps: Parameters<typeof settle>[2] = [];
    const state = settle(startReveal(spawned.state, 0, made.ctx, steps), made.ctx, steps);
    const sheet = sheetFor(state, made.ctx, legalIntents(state, made.ctx), names({ ...made, state }));
    const rows = sheet?.kind === "pick" ? sheet.options : [];
    const pig = idOf(made.state, "307067");
    expect(rows.find((row) => row.id === pig)?.caution).toContain("a Chicken leaves play");
    expect(rows.find((row) => row.id !== pig)?.caution).toBeUndefined();
  });

  it("307099:setup names the three departures by their meal (307099:A:1)", () => {
    const rows = ["breakfast", "secondBreakfast", "luncheon"].map((id) => ASKS[`307099:setup:1 @2 ${id}`]?.label);
    expect(rows).toEqual(["After Breakfast", "After Second Breakfast", "After Luncheon"]);
  });

  it("307099:A:1 asks for the trade, then Duchess's hero, and labels the row that is no card", () => {
    const trade = pickWords({ verb: "SundownTradeChicken" } as Instruction, undefined, names(built({})), null, 1);
    expect(trade.prompt).toContain("trade your Chicken");
    expect(trade.labels).toEqual({ none: "Keep your Chicken" });
    expect(pickWords({ verb: "SundownTradeChicken", card: "x", held: "y" } as Instruction, undefined, names(built({})), null, 1).prompt).toBe("Choose a hero you control to carry Duchess.");
    expect(pickWords({ verb: "SundownPutFromHand" } as Instruction, undefined, names(built({})), null, 1).labels).toEqual({ none: "Put nothing into play" });
  });
});
