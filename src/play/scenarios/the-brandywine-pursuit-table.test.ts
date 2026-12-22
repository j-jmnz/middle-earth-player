// Rules: rr.restricted, rr.player-elimination, rr.action-windows, alep.river-deck (data/rules/entries.json); ledger lines 310085:A:1, 310085:A:3, 310086:A:2, 310086:B:2, 310107:A:2, 310108:B:3, 310109:A:1, 310110:B:1.
// What the table says of The Brandywine Pursuit's pieces: the Raft marks, the Drogo and River dials, the armed Pass before Drogo drowns and the words of its picks. The engine decided each; nothing here changes one.
import { describe, expect, it } from "vitest";

import { idOf, legalIntents, opened, run, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { screens } from "../../../test/scenarios/the-brandywine-pursuit/screens.ts";
import { settle } from "../../rules/engine/machine.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { dockFor } from "../choice/table-choice.ts";
import { windowSheet } from "../choice/bar-sheets.ts";
import { stopDecision } from "../phases/stops.ts";
import { sheetFor } from "../choice/sheets.ts";
import { dialTap } from "../readouts/dials.ts";
import { raftShort } from "../readouts/fell-summer/brandywine-words.ts";
import { brandywineRowLabel } from "../readouts/fell-summer/brandywine.ts";
import { railFor } from "../phases/rail.ts";
import { scenarioDials, seatMarks } from "../readouts/scenario-dials.ts";
import { secondPilesOf } from "../store/pile-ids.ts";
import { DEFAULT_SETTINGS } from "../../ui/table-settings.ts";

const ID = "the-brandywine-pursuit";
const built = (layout: Layout) => tableFromLayout(ID, { phase: "Quest", stage: "310108", ...layout });
type Made = ReturnType<typeof built>;
const nameOf = (made: Made) => (code: string) => made.cards.get(code)?.name ?? code;
const dial = (made: Made, id: string, state = made.state) => scenarioDials(state, made.ctx, nameOf(made)).find((one) => one.id === id);
const raft = (resources: number, seat = 0) => ({ code: "310085", resources, seat });
const drowning = (damage: number) => ({ code: "310086~back", damage, upgraded: true as const });
const names = (made: Made) => ({ card: (id: string) => nameOf(made)(made.state.cards[id]?.code ?? id), code: nameOf(made), line: () => null });

describe("the Raft marks (310085:A:1, A:3)", () => {
  it("count the cards each Raft carries against its tokens, and warn as the tokens near the load", () => {
    const made = built({ seats: 2, play: [raft(12), raft(2, 1)] });
    const marks = seatMarks(made.state, made.ctx);
    expect(marks.map((mark) => mark.label)).toEqual(["P1 · Raft 2/12", "P2 · Raft 1/2"]);
    expect(marks[0]?.warn).toBeUndefined();
    expect(marks[1]?.warn?.level).toBe("near");
  });

  it("310099:A:1 and 310107:A:2 count in the loss ahead, and a load the round would cut below is critical", () => {
    const made = built({ engaged: ["310099"], staging: ["310107"], play: [raft(5)] });
    expect(seatMarks(made.state, made.ctx)[0]).toMatchObject({ warn: { level: "critical", words: "After this round the Raft holds 1: 1 card must be discarded." } });
    expect(seatMarks(made.state, made.ctx)[0]?.panel).toContain("it loses 4 tokens");
  });
});

describe("the River and Drogo dials", () => {
  it("310108:B:3 and 310109:B:3 count the locations in the victory display and never warn, with a panel that says what none explored costs", () => {
    const made = built({ victory: ["310089"] });
    expect(dial(made, "brandywine-river")).toMatchObject({ value: 1, limit: 3, goal: true });
    expect(dial(made, "brandywine-river")?.warn).toBeUndefined();
    expect(dialTap(dial(made, "brandywine-river")!)).toBe("panel");
    expect(dial(made, "brandywine-river")?.said).toContain("No active location was explored this round");
    expect(dial(built({ stage: "310109", phase: "Combat" }), "brandywine-river")).toMatchObject({ value: 0, limit: 6 });
    expect(dial(built({ stage: "310109", phase: "Combat" }), "brandywine-river")?.warn).toBeUndefined();
  });

  it("310086:B:2 warms as Drogo drowns and is critical at the last point", () => {
    expect(dial(built({ staging: [drowning(0)] }), "brandywine-drogo")).toMatchObject({ label: "Drowning", value: 0, limit: 2, warms: true, warn: { level: "near" } });
    expect(dial(built({ staging: [drowning(1)] }), "brandywine-drogo")?.warn?.level).toBe("critical");
    expect(dial(built({ play: [{ code: "310086", damage: 1 }] }), "brandywine-drogo")).toMatchObject({ label: "Drogo", icon: "damage" });
  });

  it("310086:A:2 draws no Drogo dial while he is Boating with no damage", () => {
    expect(dial(built({ play: [{ code: "310086" }] }), "brandywine-drogo")).toBeUndefined();
    expect(dial(built({ staging: [drowning(0)] }), "brandywine-drogo")).toMatchObject({ icon: "damage" });
  });

  it("lists Drogo before the River while he drowns, after it while he boats", () => {
    const order = (made: Made) => scenarioDials(made.state, made.ctx, nameOf(made)).map((one) => one.id);
    expect(order(built({ staging: [drowning(0)] }))).toEqual(["brandywine-drogo", "brandywine-river"]);
    expect(order(built({ play: [{ code: "310086", damage: 1 }] }))).toEqual(["brandywine-river", "brandywine-drogo"]);
  });

  it("a tap opens the panel, the warning first", () => {
    const hurt = dial(built({ staging: [drowning(1)] }), "brandywine-drogo")!;
    expect(dialTap(hurt)).toBe("panel");
    expect(hurt.lists?.map((list) => list.heading)).toEqual(["Warning", "Now"]);
    expect(hurt.cardId).toBeDefined();
  });

  it("captions a Raft mark with the word while the count fits", () => {
    expect(raftShort(3, 15)).toBe("Raft 3/15");
    expect(raftShort(12, 15)).toBe("12/15");
    const two = built({ seats: 2, play: [raft(12), raft(9, 1)] });
    expect(seatMarks(two.state, two.ctx).map((mark) => mark.short)).toEqual(["Raft 2/12", "Raft 1/9"]);
    expect(seatMarks(two.state, two.ctx)[0]?.panel).toContain("You may have 1 character, Item or Mount for each token.");
  });

  it("310110:B:1 says the skipped phases at Sarn Ford, with the enemies left", () => {
    const made = built({ stage: "310110", engaged: ["310097"] });
    expect(dial(made, "brandywine-ford")).toMatchObject({ value: 1 });
    expect(dial(made, "brandywine-ford")?.note).toContain("phases are skipped");
  });
});

describe("the window before the round ends (310086:A:2)", () => {
  const atRoundEnd = (made: Made): ScenarioState => settle({ ...made.state, phase: "Refresh", mode: "refresh", window: null }, made.ctx, []);
  const windowOf = (made: Made, state: ScenarioState) => windowSheet(state, made.ctx, legalIntents(state, made.ctx), names(made));
  const passOf = (made: Made, state: ScenarioState) => dockFor(windowOf(made, state), { key: "", ids: [], shares: [] }, { game: state } as never, { overlay: false, passLegal: true, surface: "table", stopPass: "Tap again: pass to planning" });

  it("arms the Pass, keeps One tap and the run to the next pause off it, and never passes it for the player", () => {
    const made = built({ staging: [drowning(1)], play: [raft(9)] });
    const state = atRoundEnd(made);
    const sheet = windowOf(made, state);
    expect(sheet).toMatchObject({ kind: "window", loses: true, armed: "Tap again: Drogo drowns and the players lose" });
    const dock = passOf(made, state);
    expect(dock.primary).toMatchObject({ arm: true, armed: "Tap again: Drogo drowns and the players lose" });
    expect(dock.primary?.plain).toBeUndefined();
    expect(dock.secondary.find((button) => button.testID === "table-pass-to-stop")).toBeUndefined();
    const settings = { ...DEFAULT_SETTINGS, stopsOn: true };
    expect(stopDecision({ game: state, sheet, legal: legalIntents(state, made.ctx), settings, running: true, held: false, seen: new Set() })).toBe("ask");
  });

  it("is an ordinary Pass while Drogo survives the round", () => {
    const made = built({ staging: [drowning(0)], play: [raft(9)] });
    expect(passOf(made, atRoundEnd(made)).primary).toMatchObject({ plain: true });
  });
});

describe("the pieces on the table", () => {
  it("310109:A:1 names the player and the tokens on each Raft row, two-handed only", () => {
    const made = built({ seats: 2, play: [raft(12), raft(9, 1)] });
    const rafts = [0, 1].map((seat) => Object.values(made.state.cards).find((card) => card.code === "310085" && card.controller === seat)!.id);
    expect(rafts.map((id) => brandywineRowLabel(made.state, made.ctx, id))).toEqual(["Makeshift Raft · Player 1's, 12 tokens", "Makeshift Raft · Player 2's, 9 tokens"]);
    expect(brandywineRowLabel(made.state, made.ctx, idOf(made.state, "dh1"))).toBeUndefined();
  });

  it("alep.river-deck draws the River deck and its discard pile", () => {
    expect(secondPilesOf(built({ piles: { riverDeck: ["310091"] } }).state)).toEqual(["riverDeck", "riverDiscard"]);
  });

  it("every moment builds", () => {
    for (const moment of screens) expect(() => tableFromLayout(ID, moment.layout)).not.toThrow();
  });
});

describe("the choice between two Sandbanks (310103:A:1)", () => {
  it("asks for the copy that takes the progress first, and each row says what it holds", () => {
    const made = built({ active: "310096", staging: [{ code: "310103", progress: 2 }, "310103"] });
    const asked = run(made, opened(made).state, { verb: "PlaceProgressOn", target: "activeLocation", amount: 2 }, { seat: 0 });
    const sheet = sheetFor(asked, made.ctx, legalIntents(asked, made.ctx), { ...names(made), card: (id) => nameOf(made)(asked.cards[id]?.code ?? id) });
    expect(sheet).toMatchObject({ kind: "pick" });
    expect(sheet?.kind === "pick" ? [sheet.note, ...sheet.options.map((option) => option.label)] : []).toEqual(["Choose the location that takes progress first.", "Sandbank · 2 progress", "Sandbank · 0 progress"]);
  });
});

describe("the phase rail at Sarn Ford (310110:B:1)", () => {
  const rail = (stage: string, phase: "Encounter" | "Combat" | "Refresh", mode: ScenarioState["mode"]) => {
    const made = built({ stage, phase });
    return railFor({ ...settle(syncConstants(made.state, made.ctx), made.ctx, []), phase, mode });
  };

  it("names only the phases the round runs beside the one running, and lists the skipped ones", () => {
    expect(rail("310110", "Encounter", "optionalEngage")).toMatchObject({ previousPhase: "Refresh", nextPhase: "Combat", skipped: ["Resource", "Planning", "Quest", "Travel"] });
    expect(rail("310110", "Refresh", "refresh")).toMatchObject({ previousPhase: "Combat", nextPhase: "Encounter" });
  });

  it("is the round's own order on any other stage", () => {
    const river = rail("310108", "Encounter", "optionalEngage");
    expect(river).toMatchObject({ previousPhase: "Travel", nextPhase: "Combat" });
    expect(river.skipped).toBeUndefined();
  });
});
