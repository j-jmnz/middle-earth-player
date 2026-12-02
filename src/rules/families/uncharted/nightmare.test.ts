// Rules: dcce.uncharted, rr.when, rr.forced, rr.cannot, rr.the-letter-x, rr.first-player (data/rules/entries.json). The Fate of Númenor Nightmare's engine: the interrupt of the travel to the Shrine (904701:A:3), progress barred on a location in the staging area that is not Uncharted
// (904701:A:2), the Lost Island flipped as if active (904712:A:1), the attackers removed down to a looked-at cost (904709:A:1) and the characters removed from the quest (904711:A:1), on the Fate of Númenor's table (test/scenarios/the-fate-of-numenor/scene.ts).
import { beforeAll, describe, expect, it } from "vitest";

import dreamChaser from "../../../../data/printed/dream-chaser.json" with { type: "json" };
import nightmareLedger from "../../../../data/printed/nightmare.json" with { type: "json" };
import { ledgerByCode, type PrintedSide } from "../../../catalog/active-text.ts";
import { WITH_COPIES } from "../../../effects/authored/nightmare/dream-chaser/the-fate-of-numenor.ts";
import { copiedLines, copyMismatch, copySource } from "../../../effects/authored/reprint.ts";
import { loadCards } from "../../../../scripts/data/load-cards.ts";

import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { CODES, answer, fateTable, finish, loadFateWorld, resolveReveal, send, type FateLayout, type FateWorld } from "../../../../test/scenarios/the-fate-of-numenor/scene.ts";
import { idOf } from "../../../../test/harness/scene-kit.ts";
import { flagged, updateCard } from "../../core/state.ts";
import { spawn } from "../../core/zones.ts";
import { syncConstants } from "../../interpret/constants.ts";

const NIGHTMARE = "904701";
const TEMPLE = "904703";
let world: FateWorld;
beforeAll(async () => {
  world = await loadFateWorld();
  for (const [code, card] of await loadPrinted(["904701", "904702", "904703", "904704", "904706", "904707", "904709", "904711", "904712"])) world.cards.set(code, card);
});

// The table with the Nightmare setup card beside the quest deck.
function make(layout: FateLayout = {}) {
  const made = fateTable(world, layout);
  const state = syncConstants(spawn(made.state, NIGHTMARE, { zone: "nightmare" }).state, made.ctx);
  return { ...made, state };
}

describe("The Fate of Númenor Nightmare (904701)", () => {
  it("A:2 bars progress on a location in the staging area that is not Uncharted, and not on a Lost Island", () => {
    const made = make({ staging: [{ code: "11035" }, { code: CODES.cursedTemple, face: "B" }, { code: "place" }] });
    const lostIsland = idOf(made.state, CODES.cursedTemple);
    expect(flagged(made.state, lostIsland, "noProgressPlaced")).toBe(false);
    expect(flagged(made.state, idOf(made.state, "place"), "noProgressPlaced")).toBe(true);
  });

  it("A:3 interrupts the travel to the Shrine while 3 or fewer double-sided locations are in the victory display: no travel, the Lost Islands lose their progress and the players choose again", () => {
    const layout: FateLayout = { phase: "Travel", uncharted: [], staging: [{ code: CODES.shrine, face: "B", progress: 2 }, { code: CODES.lushJungle, face: "B", progress: 1 }], victory: [CODES.floodedRuins, CODES.drownedGraves, CODES.cursedTemple] };
    const made = make(layout);
    const shrine = idOf(made.state, CODES.shrine);
    const run = send({ state: made.state, steps: [] }, { type: "Travel", locationId: shrine }, made.ctx);
    expect(run.state.activeLocation ?? null).toBeNull();
    expect(run.state.cards[shrine]?.zone).toBe("staging");
    expect(run.state.cards[shrine]?.face).toBe("B");
    expect(run.state.cards[shrine]?.progress).toBe(0);
    expect(run.state.cards[idOf(run.state, CODES.lushJungle)]?.progress).toBe(0);
    expect(run.state.window).toEqual({ kind: "travel" });
  });

  it("A:3 lets the travel go on with 4 or more double-sided locations in the victory display", () => {
    const made = make({ phase: "Travel", uncharted: [], staging: [{ code: CODES.shrine, face: "B" }], victory: [CODES.floodedRuins, CODES.drownedGraves, CODES.cursedTemple, CODES.lushJungle] });
    const shrine = idOf(made.state, CODES.shrine);
    // The Shrine's own Lost Island Forced effect and the stage's both hear it becoming active: the first player orders them.
    const run = answer(send({ state: made.state, steps: [] }, { type: "Travel", locationId: shrine }, made.ctx), made.ctx);
    expect(run.state.cards[shrine]?.zone).toBe("activeLocation");
  });
});

describe("Calphon's Folly (904712:A:1)", () => {
  const folly = (layout: FateLayout) => {
    const made = make(layout);
    const run = resolveReveal(made.state, made.ctx, "904712");
    return { made, run };
  };

  it("resolves the Forced effect of a flipped Lost Island as if it were active", () => {
    // Desecrated Grounds is not in the scene's codes: the Shrine's Forced effect exhausts the allies of printed cost 2 or less, which the flip must reach while the Shrine lies in the staging area.
    const { run, made } = folly({ staging: [{ code: CODES.shrine, face: "B" }], play: ["ally2"] });
    const ally = idOf(made.state, "ally2");
    expect(run.state.cards[idOf(run.state, CODES.shrine)]?.face).toBe("A");
    expect(run.state.cards[idOf(run.state, CODES.shrine)]?.zone).toBe("staging");
    expect(run.state.cards[ally]?.exhausted).toBe(true);
  });

  it("switches a Lost Island with no Forced effect with the active location", () => {
    const { run, made } = folly({ staging: [{ code: TEMPLE, face: "B" }], active: "place" });
    expect(run.state.cards[idOf(run.state, TEMPLE)]?.zone).toBe("activeLocation");
    expect(run.state.cards[idOf(made.state, "place")]?.zone).toBe("staging");
  });

  it("flips it and leaves it in the staging area with no active location to switch with", () => {
    const { run } = folly({ staging: [{ code: TEMPLE, face: "B", progress: 3 }] });
    const card = run.state.cards[idOf(run.state, TEMPLE)];
    expect(card?.zone).toBe("staging");
    expect(card?.face).toBe("A");
    expect(card?.progress).toBe(0);
  });
});

describe("Corrupted Flora (904711:A:1)", () => {
  it("removes a questing character of the player whose discarded card costs less than the number committed, and damages the rest", () => {
    const made = make({ phase: "Quest", deckOf: ["f0", "f0", "ally1"] });
    const committed = updateCard(updateCard(made.state, made.hero, { committed: true, exhausted: true }), made.hero2, { committed: true, exhausted: true });
    const run = resolveReveal(committed, made.ctx, "904711");
    const left = [made.hero, made.hero2].filter((id) => run.state.cards[id]?.committed);
    expect(left).toHaveLength(1);
    expect(run.state.cards[left[0] ?? ""]?.damage).toBe(1);
  });
});

describe("Guardian of the Golden King (904709:A:1)", () => {
  it("has the first player look at the bottom card of his deck and remove attackers until its printed cost is all that is left; the removed stay exhausted", () => {
    const made = make({ phase: "Combat", engaged: [{ code: "904709", seat: 0 }], deckOf: ["f0", "ally1"] });
    const guardian = idOf(made.state, "904709");
    const declared = send({ state: { ...made.state, window: { kind: "playerAttack" } }, steps: [] }, { type: "DeclareAttackers", enemyId: guardian, attackerIds: [made.hero, made.hero2] }, made.ctx);
    // The card looked at is shown; once the first player has seen it the attackers are asked for one at a time.
    const looked = finish(declared, made.ctx, (state) => (state.window?.kind === "choose" ? (state.window.options.includes(made.hero) ? made.hero : (state.window.options[0] ?? "")) : ""));
    // Bottom card Ally 1 costs 1: of the two attackers one is removed (the first offered) and stays exhausted; the attack goes on with the other.
    expect(looked.state.cards[made.hero]?.exhausted).toBe(true);
    expect(looked.steps.some((step) => step.kind === "attack" && step.side === "player" && step.attackerIds?.length === 1)).toBe(true);
  });
});

// The shipped ledger the copies test reads holds no Nightmare line, so the copies of this deck are checked here against data/printed: each pair of lines reads the same with each card's own name as {self}.
describe("the records this deck copies from the standard cards", () => {
  it("copy only lines that read the same on both cards", () => {
    // Two Nightmare lines word the same rule in other words: Drowned Graves "flipped to this side" for "flipped over" (904704:A:1), and Lush Jungle's en dash for the hyphen of "-1 Attack" (904706:A:1).
    const same = (line: string): string => line.replace("flipped to this side", "flipped over").replaceAll("\u2013", "-");
    const entries = [...(dreamChaser as { entries: PrintedSide[] }).entries, ...(nightmareLedger as { entries: PrintedSide[] }).entries].map((side) => ({ ...side, lines: side.lines.map(same) }));
    const ledger = ledgerByCode(entries);
    const names = new Map(loadCards().map((card) => [card.code, card.name]));
    const refused = WITH_COPIES.flatMap((record) => {
      const source = copySource(record);
      return source ? (copiedLines(record) ?? []).flatMap((pair) => { const why = copyMismatch(ledger, pair, (code) => names.get(code), source); return why ? [`${record.id}: ${why}`] : []; }) : [];
    });
    expect(refused).toEqual([]);
    expect(WITH_COPIES.filter((record) => copySource(record) != null).length).toBeGreaterThan(0);
  });
});
