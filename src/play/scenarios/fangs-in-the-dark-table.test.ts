// Rules: alep.bree-landers-player, alep.bree-landers-deck, mec108.time-x (data/rules/entries.json); ledger lines 309051:A:1, 309052:A:3, 309059:A:2. What the table says of Fangs in the Dark: the Bree-landers' seat by its name and never as "Player N",
// whose decision it makes, the dials, the Trail, the deck pile and the moments of the screen review. Each place is read for a game without the seat too.
import { describe, expect, it } from "vitest";

import { tableFromLayout } from "../../../test/harness/layout.ts";
import { screens } from "../../../test/scenarios/fangs-in-the-dark/screens.ts";
import { pictureKey } from "../canvas/picture-key.ts";
import { shownName } from "../cards/shown-name.ts";
import { offTurnPlanning } from "../phases/planning-turn.ts";
import { guideLine } from "../phases/reference.ts";
import { headerOf } from "../choice/table-choice.ts";
import { engagedWords, option } from "../choice/sheet-parts.ts";
import { chooseEnemyNote } from "../choice/sheet-notes.ts";
import { playWords } from "../cards/host-words.ts";
import { fangsDials, fangsHands } from "../readouts/fell-summer/fangs.ts";
import { scenarioDials, seatMarks } from "../readouts/scenario-dials.ts";
import { pileIds, secondPilesOf } from "../store/pile-ids.ts";
import { dialTap, peekWords, seatDial } from "../store/peek.ts";
import { shownSeat } from "../store/selectors.ts";
import { logLines } from "../store/log.ts";
import { tellEngage } from "../words/engage-line.ts";
import { otherLine } from "../words/online/online-dock.ts";
import { seatSays } from "../words/seat.ts";
import { wordsNow } from "../../ui/words/index.ts";
import type { ScenarioState } from "../../rules/core/state.ts";

const make = (seats: 1 | 2) => tableFromLayout("fangs-in-the-dark", { seats, stage: "309071", bree: { play: ["309053"] }, staging: [{ code: "309059", resources: 3 }], engaged: [{ code: "309062", seat: seats }], phase: "Planning" });
const at = (state: ScenarioState, activeSeat: number): ScenarioState => ({ ...state, activeSeat });
const names = { card: (id: string) => id } as never;
const sheet = { kind: "pick", step: "Response", title: "Choose", note: null } as never;
const words = wordsNow();

describe("the Bree-landers' seat on the table", () => {
  it.each([1, 2] as const)("309051:A:1 is a seat of its own with its cards, dial and deck (%i people)", (people) => {
    const made = make(people);
    const state = made.state;
    expect(state.ally).toBe(people);
    expect(state.seatCount).toBe(people + 1);
    expect(state.seats[state.ally!]!.threat).toBe(state.seats[state.firstPlayer]!.threat);
    expect(secondPilesOf(state)).toEqual(["breeLandersDeck"]);
    expect(pileIds(state, "breeLandersDeck", state.ally!)).toHaveLength(5);
    expect(seatDial(state.seatCount, 0, null, state.ally!, false, state.ally).hint).toBe("Shows the Bree-landers' area");
    expect(dialTap(state, null, state.ally!)).toEqual({ kind: "peek", seat: state.ally });
  });

  it("309051:A:1 solo: its decisions are titled for it, and no line calls it Player 2", () => {
    const state = make(1).state;
    const acting = at(state, state.ally!);
    expect(headerOf(sheet, acting).title).toBe("Choose");
    expect(headerOf(sheet, acting).lead).toBe("For the Bree-landers · ");
    expect(headerOf(sheet, at(state, 0)).lead).toBe("Player 1 · ");
    expect(seatSays(state, state.ally).say("choose a card")).toBe("For the Bree-landers: choose a card");
    expect(engagedWords(state, state.ally!)).toBe("engaged with the Bree-landers");
    expect(option(state, names, `seat:${state.ally}`).label).toBe("Bree-landers");
    expect(chooseEnemyNote(state, { reason: "attack", seat: state.ally! })).toBe("For the Bree-landers: choose among the enemies tied by the rules.");
    expect(playWords("Sting", "x", `seat:${state.ally}`, "threatDial", state.seatCount, false, state.ally)).toBe("Attach Sting to the Bree-landers");
    expect(peekWords(state, state.ally!)).toEqual({ text: "Viewing the Bree-landers · Player 1 is acting", back: "Back to Player 1" });
    expect(peekWords(acting, 0)).toEqual({ text: "Viewing Player 1 · the Bree-landers are acting", back: "Back to the Bree-landers" });
  });

  it("309051:A:1 two-handed: the first player is named as the one who decides for it", () => {
    const state = make(2).state;
    const acting = at(state, 2);
    expect(headerOf(sheet, acting).lead).toBe("Player 1 for the Bree-landers · ");
    expect(headerOf(sheet, { ...acting, firstPlayer: 1 }).lead).toBe("Player 2 for the Bree-landers · ");
    expect(seatSays(state, 2).titled("Crypt Key", "choose")).toBe("Player 1 for the Bree-landers, Crypt Key: choose");
  });

  it("309051:A:1 the log, the banner and the screen reader name it", () => {
    const state = make(1).state;
    const lines = logLines([{ kind: "engage", seat: state.ally!, enemyId: "e", cause: { rule: "rr.engaged" } } as never], { ...names as object, ally: state.ally, rule: () => null, line: () => null, code: (c: string) => c, effectCard: () => null } as never);
    expect(lines.map((line) => line.text)).toEqual(["e engages the Bree-landers"]);
    const told: string[] = [];
    tellEngage({ id: "e", name: "Wolf", seat: 1, ally: true }, 2, false, null, false, { open: () => null, line: (text) => told.push(text), title: () => undefined });
    expect(told).toEqual(["Engaged with the Bree-landers"]);
    expect(otherLine(at(state, state.ally!), ["Ana"])).toContain("Ana");
  });

  it("309051:A:1 at an online table its area shows while the first player decides for it", () => {
    const state = make(1).state;
    expect(shownSeat(at(state, state.ally!), null, 0)).toBe(state.ally);
    expect(shownSeat(at(state, 0), null, 0)).toBe(0);
    expect(shownSeat({ ...at(state, state.ally!), firstPlayer: 1 }, null, 0)).toBe(0);
  });

  it("309051:A:1 its planning turn is named, not numbered", () => {
    const state = make(1).state;
    const asked = { ...at(state, 0), mode: "planning" as const, window: { kind: "pass" } as never, planningSeat: state.ally! };
    const off = offTurnPlanning(asked, words);
    expect(off?.title).toBe("Actions in the Bree-landers' planning turn");
    expect(guideLine({ ...at(state, state.ally!), window: { kind: "pass" } as never, planningSeat: state.ally! }, false)).toBeNull();
  });

  it("309052:A:3 and 309059:A:2 the dials say what loses the game", () => {
    const made = make(1);
    const state = made.state;
    const trail = (count: number) => fangsDials({ ...state, cards: Object.fromEntries(Object.entries(state.cards).map(([id, card]) => [id, card.code === "309059" ? { ...card, resources: count } : card])) })[0]!;
    expect(trail(3).warn).toBeUndefined();
    expect(trail(2).warn?.level).toBe("near");
    expect(trail(1).warn?.level).toBe("critical");
    expect(scenarioDials(state, made.ctx, (code) => code).map((dial) => dial.id)).toContain("fangs-trail");
    const mark = seatMarks(state, made.ctx).find((one) => one.seat === state.ally)!;
    expect(mark.label).toBe("Bree");
    expect(mark.note).toContain("If Wolfsbane Jack leaves play, the players lose.");
    expect(mark.warn).toBeUndefined();
    const jack = state.seats[state.ally!]!.heroes[0]!;
    const hurt = { ...state, cards: { ...state.cards, [jack]: { ...state.cards[jack]!, damage: 4 } } };
    expect(fangsHands(hurt, made.ctx)[0]!.warn).toEqual({ level: "critical", words: "Wolfsbane Jack has 1 hit point left. If he leaves play, the players lose." });
  });

  it("309060:A:2 Orc-eyes shows the back of Girdley Island, by its name", () => {
    const made = tableFromLayout("fangs-in-the-dark", { bree: {}, staging: [{ code: "309060", upgraded: true }] });
    const orc = Object.values(made.state.cards).find((card) => card.code === "309060~back")!;
    expect(pictureKey(orc)).toBe("309060.B");
    expect(shownName(pictureKey(orc), made.ctx.cards.get("309060"))).toBe("Orc-eyes");
    expect(pictureKey({ code: "309060", face: "A" })).toBe("309060");
  });

  it("a game without the seat reads as before", () => {
    const made = tableFromLayout("sundown-on-the-shire", { seats: 2 });
    const state = made.state;
    expect(fangsDials(state)).toEqual([]);
    expect(fangsHands(state, made.ctx)).toEqual([]);
    expect(headerOf(sheet, at(state, 1)).lead).toBe("Player 2 · ");
    expect(seatSays(state, 1).say("choose")).toBe("Player 2: choose");
    expect(engagedWords(state, 1)).toBe("engaged with Player 2");
    expect(peekWords(state, 1)).toEqual({ text: "Viewing Player 2 · Player 1 is acting", back: "Back to Player 1" });
    expect(shownSeat(at(state, 1), null, 0)).toBe(0);
  });

  it("the committed screen moments build with the seat", () => {
    for (const moment of screens) expect(tableFromLayout("fangs-in-the-dark", moment.layout).state.ally, moment.name).toBeDefined();
  });
});
