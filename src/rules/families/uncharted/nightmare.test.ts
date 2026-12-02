// Rules: dcce.grotto-deck, dcce.stormcaller-elite, rr.cancel, rr.first-player, rr.resources, rr.step-6-4-3, rr.then, rr.reveal, faq.lasting-effects (data/rules/entries.json). The mechanics the Drowned Ruins Nightmare adds (ledger lines 905201:A:2, 905201:A:3,
// 905204:A:1, 905208:A:1, 905209:A:2, 905211:A:1), each read from its record on the Drowned Ruins' table (test/scenarios/the-drowned-ruins/scene.ts).
import { beforeAll, describe, expect, it } from "vitest";

import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { CODES, finish, idOf, loadRuinsWorld, resolveRecords, ruinsFight, ruinsTable, send, type RuinsLayout, type RuinsWorld } from "../../../../test/scenarios/the-drowned-ruins/scene.ts";
import { flagged, heldAmount, updateCard } from "../../core/state.ts";
import { spawn } from "../../core/zones.ts";
import { addStandIns, revealFromTop } from "../../../../test/harness/scene-kit.ts";
import { progressRoom } from "../south/locations.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { settle } from "../../engine/machine.ts";
import type { EngineStep } from "../../core/intents.ts";
import { fireForced } from "../../windows/triggers.ts";
import { placeProgress } from "../../interpret/effect-verbs.ts";
import type { ScenarioState } from "../../core/state.ts";
import { printedOf } from "../../core/printed.ts";

const SETUP = "905201";
const SHRINE = { code: "12094", back: "12095", pile: "setAside" as const };

let world: RuinsWorld;
beforeAll(async () => {
  world = await loadRuinsWorld();
  addStandIns(world.cards, ["undead", "raider"]);
  for (const [code, card] of await loadPrinted(["905201", "905202", "905203", "905204", "905205", "905206", "905207", "905208", "905209", "905210", "905211"])) world.cards.set(code, card);
});
const make = (layout: RuinsLayout = {}) => ruinsTable(world, { phase: "Quest", ...layout });
// The table with the Nightmare setup card beside the quest deck, after the stage's reveal has been announced to its Forced effects (905201:A:3 sets the flag as stage 2A is revealed).
const withSetup = (state: ScenarioState, made: ReturnType<typeof make>): ScenarioState => {
  const steps: EngineStep[] = [];
  const revealed = fireForced(syncConstants(spawn(state, SETUP, { zone: "nightmare" }).state, made.ctx), { trigger: "stageRevealed", seat: null, subject: state.questStage ?? "" }, made.ctx, steps);
  // The mode stops the round where it is, so only what the records do is read (as resolveRecords does).
  return finish({ state: settle({ ...revealed, window: null, mode: "stopped" }, made.ctx, steps), steps }, made.ctx).state;
};

describe("the setup card (905201:A:2, 905201:A:3)", () => {
  it("905201:A:3 Captain Sahír attacks each player in turn order when stage 2 flips him, the first player first, and leaves the game after the last attack", () => {
    const made = make({ seats: 2, stage: "12093", doubleSided: [SHRINE], setAside: ["12094"], play: [CODES.captainSahir], deck: ["f0", "f0", "undead", "f0", "f0"] });
    const withFlag = withSetup(made.state, made);
    expect(flagged(withFlag, "table", "attacksEachPlayer")).toBe(true);
    const done = resolveRecords(withFlag, made.ctx, "12093", "whenRevealed", withFlag.questStage ?? undefined, undefined, false);
    expect(done.state.window).toMatchObject({ kind: "defense", seat: 0 });
    const sahir = done.state.window?.kind === "defense" ? done.state.window.enemyId : "";
    const first = send(done, { type: "Undefended", heroId: made.hero }, made.ctx);
    // The second attack follows the first, against the second player, before Sahír leaves the game.
    expect(first.state.window).toMatchObject({ kind: "defense", seat: 1 });
    expect(first.state.cards[sahir]?.zone).toBe("staging");
    const second = send(first, { type: "Undefended", heroId: made.seat1Hero! }, made.ctx);
    const after = finish(second, made.ctx).state;
    expect(after.cards[sahir]?.zone).toBe("removed");
    expect(after.cards[made.hero]!.damage + after.cards[made.hero2]!.damage).toBeGreaterThan(0);
    expect(after.cards[made.seat1Hero!]!.damage).toBeGreaterThan(0);
  });

  it("905201:A:3 without the flag Sahír attacks the first player alone", () => {
    const made = make({ seats: 2, stage: "12093", doubleSided: [SHRINE], setAside: ["12094"], play: [CODES.captainSahir], deck: ["f0", "f0", "undead", "f0", "f0"] });
    const done = resolveRecords(made.state, made.ctx, "12093", "whenRevealed", made.state.questStage ?? undefined, undefined, false);
    const first = send(done, { type: "Undefended", heroId: made.hero }, made.ctx);
    const after = finish(first, made.ctx).state;
    expect(after.cards[made.seat1Hero!]!.damage).toBe(0);
  });
});

describe("Undersea Cave Troll (905208:A:1)", () => {
  it("905208:A:1 each point of excess damage discards 1 resource from a hero's pool of the defending player", () => {
    const fight = ruinsFight(world, "f0", "905208", {}, { undefended: true, tweak: (state, made) => updateCard(updateCard(state, made.hero, { resources: 3 }), made.hero2, { resources: 3 }) });
    // The attack (7 Attack) lands on one hero: the points beyond its hit points are the excess.
    const hit = [fight.made.hero, fight.made.hero2].map((id) => fight.run.state.cards[id]!);
    const landed = hit.find((card) => card.damage > 0)!;
    const hitPoints = printedOf(fight.made.ctx.cards, landed.code).health ?? 0;
    const excess = Math.max(0, landed.damage - hitPoints);
    expect(excess).toBeGreaterThan(0);
    expect(hit.reduce((sum, card) => sum + card.resources, 0)).toBe(6 - excess);
  });
});

describe("Sulfur Cloud (905211:A:1)", () => {
  const underwater = (layout: RuinsLayout = {}) => make({ sided: [{ code: "12101", back: "12098", zone: "staging" }, { code: "12102", back: "12099", zone: "staging" }], ...layout });
  const place = (made: ReturnType<typeof make>, state: ScenarioState, id: string, amount: number) => placeProgress(state, id, amount, made.ctx, []);

  it("905211:A:1 no more than the limit's progress goes on Underwater locations in all, and the count restarts with the phase", () => {
    const made = underwater();
    const [one, two] = made.state.staging.map((id) => id);
    // The chosen number is 1, so the table holds 2 times 1, plus the 1 that keeps a limit of 0 held.
    const limited = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: "table", sourceId: "x", stat: "underwaterProgressLimit" as const, amount: 3, until: "endOfPhase" as const }] };
    const a = place(made, limited, one!, 5);
    expect(a.cards[one!]!.progress).toBe(2);
    const b = place(made, a, two!, 5);
    expect(b.cards[two!]!.progress).toBe(0);
    expect(progressRoom(b, two!, made.ctx.cards)).toBe(0);
  });

  it("905211:A:1 a limit of 0 places none, and a location that is not Underwater is not held to the limit", () => {
    const made = make({ sided: [{ code: "12101", back: "12098", zone: "staging" }], staging: ["place"] });
    const limited = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: "table", sourceId: "x", stat: "underwaterProgressLimit" as const, amount: 1, until: "endOfPhase" as const }] };
    const [under, plain] = [made.state.staging.find((id) => made.state.cards[id]?.code === "12101")!, made.state.staging.find((id) => made.state.cards[id]?.code === "place")!];
    expect(place(made, limited, under, 3).cards[under]!.progress).toBe(0);
    expect(heldAmount(limited, "table", "underwaterProgressLimit")).toBe(1);
    expect(progressRoom(limited, plain, made.ctx.cards)).toBeGreaterThan(0);
  });

  it("905211:A:1 reads the record: with an Underwater active location the first player chooses, each player's threat rises and the limit is held", () => {
    const made = make({ sided: [{ code: "12101", back: "12098", zone: "activeLocation" }] });
    const run = resolveRecords(made.state, made.ctx, "905211", "whenRevealed", undefined, () => "x1", true);
    expect(run.state.seats[0]!.threat).toBe(29);
    expect(heldAmount(run.state, "table", "underwaterProgressLimit")).toBe(3);
  });

  it("905211:A:1 gains surge and changes nothing else with no Underwater active location", () => {
    const made = make({ sided: [{ code: "12098", back: "12101", zone: "activeLocation" }], deck: ["f0", "f0"] });
    const run = resolveRecords(made.state, made.ctx, "905211", "whenRevealed", undefined, () => "x1", true);
    expect(run.state.seats[0]!.threat).toBe(28);
    expect(heldAmount(run.state, "table", "underwaterProgressLimit")).toBe(0);
  });
});

describe("Flooded Caverns (905209:A:2)", () => {
  it("905209:A:2 returns an Underwater location from the victory display to the bottom of the Grotto deck, Grotto side up, then returns itself to the staging area", () => {
    const made = make({ doubleSided: [{ code: "12098", back: "12101", pile: "grottoDeck" as const }, { code: "12099", back: "12102", pile: "grottoDeck" as const }], active: "905209", victory: ["12101"] });
    const won = idOf(made.state, "12101");
    const state = updateCard(made.state, won, { other: "12098", progress: 4 });
    const run = resolveRecords(state, made.ctx, "905209", "forced", idOf(state, "905209"), undefined, true);
    const deck = run.state.uncharted?.deck ?? [];
    expect(deck.at(-1)).toBe(won);
    expect(run.state.cards[won]).toMatchObject({ code: "12098", zone: "unchartedDeck", progress: 0 });
    expect(run.state.cards[idOf(run.state, "905209")]?.zone).toBe("staging");
  });

  it("905209:A:2 stays the active location when no Underwater location lies in the victory display (rr.then)", () => {
    const made = make({ active: "905209" });
    const run = resolveRecords(made.state, made.ctx, "905209", "forced", idOf(made.state, "905209"), undefined, true);
    expect(run.state.cards[idOf(run.state, "905209")]?.zone).toBe("activeLocation");
  });
});

describe("Jagged Cavern (905204:A:1)", () => {
  const reveal = (state: ScenarioState, made: ReturnType<typeof make>, code: string) => {
    const before = state.seats[0]!.threat;
    const done = finish({ state: revealFromTop(state, made.ctx, code, []).state, steps: [] }, made.ctx);
    return { state: done.state, raised: done.state.seats[0]!.threat - before };
  };

  it("905204:A:1 the first treachery revealed each round gains doomed 1 and surge, the next one nothing", () => {
    const made = make({ sided: [{ code: "905204", back: "905202", zone: "activeLocation" }], deck: ["f0", "f0", "f0"] });
    const first = reveal(made.state, made, "treachery");
    expect(first.raised).toBe(1);
    const second = reveal(first.state, made, "treachery");
    expect(second.raised).toBe(0);
  });

  it("905204:A:1 gives nothing while it is not the active location", () => {
    const made = make({ deck: ["f0", "f0", "f0"] });
    expect(reveal(made.state, made, "treachery").raised).toBe(0);
  });
});
