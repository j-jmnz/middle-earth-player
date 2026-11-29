// Rules: docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md (Table); ledger lines 22148:A:2, 22159:A:1, 22159:B:2, 22159:B:3, 22160:B:2, 22158:A:2, 22158:A:3, 22161:A:1, 22149:A:1, 22152:A:2, 22155:A:2.
// What the table says of The Fortress of Nurn's pieces: the Castles dial, Thane Ulchor's damage cap and Threat X, the Dungeons' cap, the seat marks and pills of the cards under the Castle side quests, the owner named on each choice, and that no piece names a Storm the Castle card's B side before it is flipped.
import { describe, expect, it } from "vitest";

import { updateCard } from "../../rules/core/state.ts";
import { moveCard } from "../../rules/core/zones.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { settle } from "../../rules/engine/machine.ts";
import { legalIntents } from "../../rules/engine/legal.ts";
import { askCurrentQuest } from "../../rules/families/wilderland/night.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { sheetFor } from "../choice/sheets.ts";
import { holds } from "../../rules/interpret/conditions.ts";
import { idOf, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { screens } from "../../../test/scenarios/the-fortress-of-nurn/screens.ts";
import { slotNumbers } from "../cards/card-effects.ts";
import { previewCards } from "../cards/table-preview.ts";
import { shownName } from "../cards/shown-name.ts";
import { captionOf, fitsCaption } from "../chrome/top-bar-layout.ts";
import { scenarioDials, seatMarks } from "../readouts/scenario-dials.ts";
import { secondPilesOf } from "../store/pile-ids.ts";
import { ASKS } from "../words/asks/the-fortress-of-nurn.ts";
import { nightBranchWords, nightChooseNote, nightIsCurrentChoice } from "../words/scenarios/night.ts";
import { wilderlandBranchNow } from "../words/scenarios/wilderland.ts";
import type { Instruction } from "../../catalog/boundary.ts";

const ID = "the-fortress-of-nurn";
const built = (layout: Layout) => tableFromLayout(ID, { phase: "Quest", stage: "22159", side: "B", ...layout });
const dialsOf = (layout: Layout) => {
  const made = built(layout);
  return scenarioDials(made.state, made.ctx, (code) => made.cards.get(code)?.name ?? code);
};
const POWER = ["21066", "21067", "21068"];
const HIDDEN = /Castle Garrison|Lethal Counterattack|No Quarter|Stronghold of Mordor/;

describe("the Castles dial", () => {
  it("22159:B:3 counts the Castle side quests in the victory display against the 3 stage 1B waits for, a goal dial", () => {
    const castles = dialsOf({ victory: ["22161", "22162"] }).find((dial) => dial.id === "castles");
    expect(castles).toMatchObject({ testID: "nurn-castles", label: "Castles", value: 2, limit: 3, goal: true });
    expect(castles?.warn).toBeUndefined();
    expect(castles?.note).toContain("2 Castle side quests in the victory display");
  });

  it("22159:B:2 warns when the stage is full and says what it waits for, and 22159:A:1 shows the dial on side A without the warning", () => {
    const full = dialsOf({ progress: 3, victory: ["22161"] }).find((dial) => dial.id === "castles");
    expect(full?.warn?.level).toBe("near");
    expect(full?.warn?.words).toContain("waits for 3 Castle side quests");
    expect(full?.warn?.words).toContain("the end of the round");
    const early = dialsOf({ side: "A", progress: 0 }).find((dial) => dial.id === "castles");
    expect(early).toMatchObject({ value: 0, limit: 3 });
    expect(early?.warn).toBeUndefined();
    expect(dialsOf({ stage: "22160" }).find((dial) => dial.id === "castles")).toBeUndefined();
  });
});

describe("Thane Ulchor's dials", () => {
  it("22148:A:2 says his Threat X, 1 more than the Castle side quests in the victory display", () => {
    const none = dialsOf({ staging: ["22148"] }).find((dial) => dial.id === "ulchor");
    expect(none).toMatchObject({ testID: "nurn-ulchor", label: "Ulchor", value: 1 });
    const three = dialsOf({ staging: ["22148"], victory: ["22161", "22162", "22163"] }).find((dial) => dial.id === "ulchor");
    expect(three?.value).toBe(4);
    expect(three?.note).toContain("X: 4");
    expect(dialsOf({ staging: [] }).find((dial) => dial.id === "ulchor")).toBeUndefined();
  });

  it("22160:B:2 puts the damage on him against the progress on stage 2B first, warns at the cap and says no damage with no progress", () => {
    const dials = dialsOf({ stage: "22160", progress: 5, staging: [{ code: "22148", damage: 3 }] });
    expect(dials.map((dial) => dial.id)).toEqual(["damage", "ulchor"]);
    expect(dials[0]).toMatchObject({ testID: "nurn-damage", label: "Damage", value: 3, limit: 5 });
    expect(dials[0]?.warn).toBeUndefined();
    const atCap = dialsOf({ stage: "22160", progress: 3, staging: [{ code: "22148", damage: 3 }] })[0];
    expect(atCap?.warn?.level).toBe("near");
    const none = dialsOf({ stage: "22160", progress: 0, staging: ["22148"] })[0];
    expect(none?.limit).toBeUndefined();
    expect(none?.warn?.words).toContain("no progress");
    expect(none?.note).toContain("takes no more damage than the 0 progress on this stage (0: none)");
    // The tap shows the stage first (the cap is its progress), then Thane Ulchor.
    expect(none).toMatchObject({ cardId: expect.any(String), extra: [expect.any(String)] });
    expect(none?.cardId).not.toBe(none?.extra?.[0]);
  });
});

describe("the Dungeons' cap", () => {
  it("22158:A:2 shows the progress placed this round against the 4, and warns at the cap", () => {
    const three = dialsOf({ staging: ["22158"], progressPlaced: 3 }).find((dial) => dial.testID === "nurn-dungeons");
    expect(three).toMatchObject({ label: "Dungeons", value: 3, limit: 4 });
    expect(three?.warn).toBeUndefined();
    expect(fitsCaption(captionOf(three!.label, three!.short))).toBe(true);
    const four = dialsOf({ staging: ["22158"], progressPlaced: 4 }).find((dial) => dial.testID === "nurn-dungeons");
    expect(four?.warn?.level).toBe("near");
    expect(dialsOf({ progressPlaced: 3 }).find((dial) => dial.testID === "nurn-dungeons")).toBeUndefined();
  });

  it("puts the Castles dial first and the Dungeons last on stage 1B", () => {
    expect(dialsOf({ staging: ["22148", "22158"] }).map((dial) => dial.id)).toEqual(["castles", "ulchor", "cap"]);
  });
});

const UNDER: NonNullable<Layout["under"]> = [{ code: "filler", to: "22161", owner: 0 }, { code: "filler", to: "22161", owner: 0 }, { code: "filler", to: "22162", owner: 1 }, { code: "21066", to: "22161", up: true }];

describe("the cards under the Castle side quests", () => {
  it("22149:A:1 marks each seat with its facedown cards under the Castle side quests, a count and never which, and the caption fits", () => {
    const pair = built({ seats: 2, staging: ["22161", "22162"], under: UNDER });
    const marks = seatMarks(pair.state, pair.ctx);
    expect(marks.map((mark) => mark.label)).toEqual(["P1 · Under 2", "P2 · Under 1"]);
    expect(marks[0]?.note).toContain("Player 1 has 2 cards of their deck facedown under the Castle side quests");
    for (const mark of marks) {
      expect(fitsCaption(captionOf(mark.label, mark.short)), mark.label).toBe(true);
      expect(mark.note).not.toContain("filler");
    }
    const solo = built({ staging: ["22161"], under: UNDER.slice(0, 2) });
    expect(seatMarks(solo.state, solo.ctx)).toMatchObject([{ seat: 0, label: "Under 2" }]);
    expect(seatMarks(solo.state, solo.ctx)[0]?.note).toContain("You have 2 cards of your deck");
    expect(seatMarks(built({ staging: ["22161"] }).state, built({ staging: ["22161"] }).ctx)).toEqual([]);
  });

  it("22149:A:1 captions a seat's mark with its seat when the whole label fits, and with the bare count only when it does not", () => {
    const many = Array.from({ length: 32 }, () => ({ code: "filler", to: "22161", owner: 0 }));
    const marks = [UNDER, many].map((under) => seatMarks(built({ seats: 2, staging: ["22161", "22162"], under }).state, built({ seats: 2, staging: ["22161", "22162"], under }).ctx)[0]);
    for (const mark of marks) {
      expect(mark?.short == null, mark?.label).toBe(fitsCaption(mark?.label ?? ""));
      expect(fitsCaption(captionOf(mark?.label ?? "", mark?.short)), mark?.label).toBe(true);
    }
    expect(captionOf(marks[1]?.label ?? "", marks[1]?.short)).toBe(fitsCaption(marks[1]?.label ?? "") ? "P1 \u00b7 Under 32" : "Under 32");
    // Solo the label has no seat and fits whole: no short form; two-handed "P1 · Under 2" does not fit the disc's caption, so the bare count stands in.
    const solo = built({ staging: ["22161"], under: UNDER.slice(0, 2) });
    expect(seatMarks(solo.state, solo.ctx)[0]).toMatchObject({ label: "Under 2" });
    expect(seatMarks(solo.state, solo.ctx)[0]?.short).toBeUndefined();
    expect(marks[0]).toMatchObject({ label: "P1 \u00b7 Under 2", short: "Under 2" });
  });

  it("22159:A:1 counts the cards under the quest deck in the note, not in the label", () => {
    const made = built({ staging: ["22161"], under: [{ code: "filler", to: "22159", owner: 0 }, { code: "filler", to: "22161", owner: 0 }] });
    const mark = seatMarks(made.state, made.ctx)[0];
    expect(mark?.label).toBe("Under 1");
    expect(mark?.note).toContain("1 card under the quest deck");
  });

  it("22161:A:1 gives each Castle side quest a pill with its facedown cards and the faceup Power of Mordor card, named", () => {
    const made = built({ seats: 2, staging: ["22161", "22162"], under: UNDER });
    const pill = slotNumbers(made.state, made.ctx, idOf(made.state, "22161")).under;
    expect(pill).toMatchObject({ text: "2 under +1", count: 2, belowName: true });
    expect(pill?.speech).toContain("2 cards facedown under it (Player 1 2, Player 2 0)");
    expect(pill?.speech).toContain("The faceup Power of Mordor card");
    expect(pill?.speech).not.toContain("filler");
    expect(slotNumbers(made.state, made.ctx, idOf(made.state, "22162")).under?.text).toBe("1 under");
    // The cards under the quest deck have no pill (the stage card is too small): the Castles dial says them.
    const deck = built({ seats: 2, under: [{ code: "filler", to: "22159", owner: 0 }, { code: "filler", to: "22159", owner: 1 }, { code: "filler", to: "22159", owner: 1 }] });
    expect(slotNumbers(deck.state, deck.ctx, idOf(deck.state, "22159")).under).toBeNull();
    const castles = scenarioDials(deck.state, deck.ctx, (code) => code).find((dial) => dial.id === "castles");
    expect(castles?.note).toContain("3 cards lie facedown under the quest deck (Player 1 1, Player 2 2)");
  });

  it("21066 is a second pile beside the quest deck while the game deals the Power of Mordor deck", () => {
    expect(secondPilesOf(built({ piles: { powerOfMordorDeck: POWER } }).state)).toEqual(["powerOfMordorDeck"]);
  });
});

describe("a Storm the Castle keeps its B side hidden until it is flipped", () => {
  it("22161:A:1 shows no quest points on the A side, and the printed number on the B side once it is flipped", () => {
    for (const [code, points] of [["22161", 6], ["22162", 10], ["22163", 12], ["22164", 8]] as const) {
      const made = built({ staging: [code] });
      const id = idOf(made.state, code);
      expect(slotNumbers(made.state, made.ctx, id).questPoints, code).toBeNull();
      const flipped = updateCard(made.state, id, { face: "B" });
      expect(slotNumbers(flipped, made.ctx, id).questPoints, code).toBe(points);
    }
  });

  it("no dial, mark, pill or ask says a B side's title before the flip", () => {
    const made = built({ seats: 2, staging: ["22148", "22158", "22161", "22162", "22163", "22164"], victory: ["22161"], under: UNDER, progressPlaced: 2 });
    const words = [
      ...scenarioDials(made.state, made.ctx, (code) => made.cards.get(code)?.name ?? code).flatMap((dial) => [dial.name, dial.note, dial.limitWords, dial.warn?.words]),
      ...seatMarks(made.state, made.ctx).flatMap((mark) => [mark.label, mark.note]),
      ...["22161", "22162", "22163", "22164"].flatMap((code) => {
        const under = slotNumbers(made.state, made.ctx, idOf(made.state, code)).under;
        return [under?.text, under?.speech];
      }),
      ...Object.values(ASKS).flatMap((ask) => [JSON.stringify(ask.note), JSON.stringify(ask.label), ask.why]),
    ];
    for (const text of words) expect(text ?? "", String(text)).not.toMatch(HIDDEN);
  });
});

describe("the asks name their owner and arm the cautions", () => {
  it("22149:A:1, 22153:A:2, 22149:A:2 and 22158:A:3 place and take own cards: each is the player's own choice, and the Dungeons' quest pick is the first player's", () => {
    for (const key of ["22149:forced:1 @0 Pick", "22149:forced:1 @1 Pick", "22149:shadow:1 @1.0 Pick", "22149:shadow:1 @1.1 Pick", "22153:travel:1 @0.0 Pick", "22153:travel:1 @0.1 Pick", "22158:response:1 @1.0 TakeFromUnderPicked"]) expect(ASKS[key]?.owned, key).toBe(true);
    expect(ASKS["22158:response:1 @0 Pick"]?.owned).toBeUndefined();
    expect(String(ASKS["22158:response:1 @0 Pick"]?.note)).toContain("{owner} chooses a Castle side quest");
    expect(ASKS["22150:whenRevealed:1 @0 Choose"]?.owned).toBeUndefined();
  });

  it("22152:A:2 and 22155:A:2 arm a caution only on the picked last hero that the damage destroys", () => {
    const made = built({ staging: ["22148"] });
    const caution = ASKS["22152:forced:1 @0 Pick"]?.caution?.when;
    expect(ASKS["22155:travel:1 @0 AssignDamage"]?.caution?.when).toEqual(caution);
    const heroes = Object.values(made.state.cards).filter((card) => card.zone === "heroes");
    const [first, ...others] = heroes;
    const armed = (state: ScenarioState, id: string, damage: number): boolean => caution != null && holds(updateCard(state, id, { damage }), caution, { actor: 0, sourceId: null, returned: 0, picked: [id] }, made.ctx);
    // Three heroes: the damage never eliminates.
    expect(armed(made.state, first!.id, 5)).toBe(false);
    let alone = made.state;
    for (const other of others) alone = moveCard(alone, other.id, { zone: "discard", seat: 0 });
    expect(armed(alone, first!.id, 5)).toBe(true);
    expect(armed(alone, first!.id, 0)).toBe(false);
    expect(Object.keys(ASKS).filter((key) => ASKS[key]?.caution)).toEqual(["22152:forced:1 @0 Pick", "22155:travel:1 @0 AssignDamage"]);
  });
});

describe("the shot moments", () => {
  it("each names a printed line and builds a table with its dials", () => {
    expect(screens.map((moment) => moment.name)).toEqual(expect.arrayContaining(["castles-and-ulchor", "under-the-castle-quests", "final-confrontation"]));
    for (const moment of screens) expect(moment.note, moment.name).toMatch(/\d{5}:[AB]:\d/);
  });
});

// The first player's choice of the current quest at stage 1B: the main quest is not offered, and the four Storm the Castle cards share one title and show no B side.
describe("the current-quest choice at stage 1B", () => {
  const STORMS = ["22161", "22162", "22163", "22164"];
  const choice = (made: ReturnType<typeof built>): Extract<Instruction, { verb: "Choose" }> => ({ verb: "Choose", who: "firstPlayer", options: STORMS.map((code) => ({ id: idOf(made.state, code), instructions: [{ verb: "MakeCurrentQuest" as const, card: idOf(made.state, code) }] })) });
  const names = (made: ReturnType<typeof built>) => ({ card: (id: string) => made.cards.get(made.state.cards[id]?.code ?? "")?.name ?? id, code: (code: string) => made.cards.get(code)?.name ?? code });
  const sheet = (layout: Layout = {}) => {
    const made = built({ progress: 3, staging: ["22148", ...STORMS], ...layout });
    const game = { ...made.state, window: { kind: "choose" as const, seat: 0, options: [], cardIds: [] } as never };
    const choose = choice(made);
    const now = { ...wilderlandBranchNow(game, made.ctx, choose, 0, null) };
    return { made, game, choose, now, rows: choose.options.map((option) => nightBranchWords(choose, option.id, names(made), null, now) ?? ""), note: nightChooseNote(choose, game, made.ctx, names(made)) ?? "" };
  };

  it("22159:B:2 names no quest points of a hidden B side and tells the four cards apart by their place in the staging area", () => {
    const { rows, made, choose } = sheet();
    expect(nightIsCurrentChoice(choose)).toBe(true);
    expect(rows).toEqual(["Make 1st Storm the Castle current (0 progress)", "Make 2nd Storm the Castle current (0 progress)", "Make 3rd Storm the Castle current (0 progress)", "Make 4th Storm the Castle current (0 progress)"]);
    // The place is the table's order: the staging area's, the same ids the cards lie in.
    const order = made.state.staging.filter((id) => STORMS.includes(made.state.cards[id]?.code ?? ""));
    expect(choose.options.map((option) => option.id)).toEqual(expect.arrayContaining(order));
    for (const row of rows) expect(row).not.toMatch(/\b(of|\/) ?(6|10|12|8)\b|[A-Z]\d+/);
  });

  it("22159:B:2 says the main quest is not offered and why, never a raw id and never a choice of no current quest", () => {
    const { note } = sheet();
    expect(note).toContain("Choose 1 of the 4 side quests in the staging area to be the current quest");
    expect(note).toContain("Assault on Dol Rhugar has 3 progress: it cannot be the current quest");
    expect(note).not.toContain("no current quest");
    expect(note).not.toMatch(HIDDEN);
  });

  it("22159:B:2 gives a flipped Castle its own quest points and title", () => {
    const made = built({ progress: 3, staging: ["22148", ...STORMS] });
    const flipped = updateCard(made.state, idOf(made.state, "22162"), { face: "B" });
    const game = { ...flipped, window: { kind: "choose" as const, seat: 0, options: [], cardIds: [] } as never };
    const choose = choice(made);
    expect(wilderlandBranchNow(game, made.ctx, choose, 0, null).quests?.[idOf(game, "22162")]).toBe("0 of 10 progress");
    expect(wilderlandBranchNow(game, made.ctx, choose, 0, null).named?.[idOf(game, "22162")]).toBeUndefined();
    expect(shownName("22162.B", made.cards.get("22162"))).toBe("Lethal Counterattack");
    expect(shownName("22162", made.cards.get("22162"))).toBe("Storm the Castle");
  });
});

// The choice the engine builds (askCurrentQuest) at stage 1B with 3 progress, read through the live sheet: the title, the note and the rows together.
describe("the current-quest sheet at stage 1B", () => {
  const open = (effectId?: string) => {
    const made = built({ progress: 3, staging: ["22148", "22161", "22162", "22163", "22164"] });
    const state = syncConstants({ ...made.state, sideQuests: true, window: null }, made.ctx);
    const asked = settle({ ...(askCurrentQuest(state, made.ctx, []) ?? state), window: null }, made.ctx, []);
    // A frame under another effect id leaves the Choose as it is.
    const game = effectId ? { ...asked, stack: asked.stack.map((frame) => (frame.data.kind === "effect" ? { ...frame, data: { ...frame.data, effectId } } : frame)) } : asked;
    const names = { card: (id: string) => made.cards.get(made.state.cards[id]?.code ?? "")?.name ?? id, line: () => null };
    return sheetFor(game, made.ctx, legalIntents(game, made.ctx), names);
  };

  it("22159:B:2 titles the sheet for its frame and gives the note and the four rows of the cards by their place", () => {
    const sheet = open();
    if (sheet?.kind !== "pick") throw new Error("no pick sheet");
    expect(sheet.title).toBe("Choose the current quest");
    expect(sheet.note).toContain("Assault on Dol Rhugar has 3 progress: it cannot be the current quest");
    expect(sheet.options.map((option) => option.label)).toEqual(["Make 1st Storm the Castle current (0 progress)", "Make 2nd Storm the Castle current (0 progress)", "Make 3rd Storm the Castle current (0 progress)", "Make 4th Storm the Castle current (0 progress)"]);
    for (const row of sheet.options) expect(row.label).not.toMatch(HIDDEN);
  });

  it("22159:B:2 keys the title on the frame, not on the shape of the Choose", () => {
    const sheet = open("other:frame");
    expect(sheet?.kind === "pick" ? sheet.title : null).not.toBe("Choose the current quest");
  });
});

describe("the preview of a Storm the Castle", () => {
  const preview = (layout: Layout, code = "22161") => {
    const made = built({ seats: 2, staging: ["22161", "22162"], under: UNDER, ...layout });
    const id = idOf(made.state, code);
    const cards = previewCards(made.state, made.ctx, id, (key) => ({ name: shownName(key, made.cards.get(key.replace(/\.B$/, ""))), source: null }), (cardId) => made.cards.get(made.state.cards[cardId]?.code ?? "")?.name ?? cardId).cards;
    return { made, id, card: cards[0] };
  };

  it("22161:A:1 offers no Details while its B side is hidden and shows neither its quest points nor its code in a line", () => {
    const { card } = preview({});
    expect(card?.sealed).toBe(true);
    const words = [card?.title, card?.detail, card?.text, ...(card?.effects ?? []), ...(card?.tokens ?? []), card?.name].join(" ");
    expect(words).not.toMatch(HIDDEN);
    expect(words).not.toMatch(/\b(6|10|12|8) (quest points|progress)|\/ ?(6|10|12|8)\b/);
  });

  it("22161:A:1 says each seat's cards under it and where they go, and names the faceup Power of Mordor card", () => {
    const { card } = preview({});
    expect(card?.detail).toContain("Player 1: 2 cards facedown under it. When it is defeated they are shuffled into Player 1's deck.");
    expect(card?.detail).toContain("Faceup under it:");
    expect(card?.detail).not.toContain("back to hand");
    const solo = preview({ seats: 1, under: UNDER.slice(0, 2) });
    expect(solo.card?.detail).toContain("2 cards facedown under it. When it is defeated they are shuffled into your deck.");
  });

  it("22161:A:1 offers Details again once the card is flipped", () => {
    const made = built({ staging: ["22161"] });
    const flipped = updateCard(made.state, idOf(made.state, "22161"), { face: "B" });
    const card = previewCards(flipped, made.ctx, idOf(flipped, "22161"), () => ({ name: "x", source: null }), () => "x").cards[0];
    expect(card?.sealed).toBeUndefined();
  });

  it("22161:A:1 counts the Power of Mordor card in the count form of the pill", () => {
    const made = built({ seats: 2, staging: ["22161", "22162"], under: UNDER });
    expect(slotNumbers(made.state, made.ctx, idOf(made.state, "22161")).under).toMatchObject({ count: 2, countText: "2+1" });
  });
});
