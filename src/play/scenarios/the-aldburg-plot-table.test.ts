// Rules: rr.objective-cards, rr.attachment-cards, rr.damage, rr.quest-advancement, rr.first-player (data/rules/entries.json); ledger lines 301035:B:3, 301036:B:1, 301037:B:1, 301037:B:3, 301021:A:1, 301029:A:1, 301029:A:2, 301030:A:1, 301018:B:1 (docs/scenarios/oaths-of-the-rohirrim/the-aldburg-plot.md, Table).
// What the table says of The Aldburg Plot's pieces: the Clues dial against the 8 Clue objectives with what each stage does with the count, a Clue drawn under its hero, Ossian's damage cap for the round, the ally Misty Street holds facedown, and the progress Well-lit Hall allows.
// The engine decided each number; nothing here changes one. No control types damage, resources, threat, progress or life.
import { describe, expect, it } from "vitest";

import { type ScenarioState } from "../../rules/core/state.ts";
import { idOf, resolveRecords, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

import { aldburgCapWords, aldburgDetail, aldburgHeldMark } from "../readouts/eorl/aldburg.ts";
import { scenarioDials } from "../readouts/scenario-dials.ts";
import { previewCards } from "../cards/table-preview.ts";
import { zoneSelector } from "../store/selectors.ts";

const ID = "the-aldburg-plot";
const NAMES: Record<string, string> = { "301035": "Evil Under the Moon", "301036": "Gathering Clues", "301037": "The Uncertain Dawn", "301021": "Ossian", "301029": "Misty Street" };
const codeName = (code: string) => NAMES[code] ?? code;
const at = (layout: Layout = {}) => tableFromLayout(ID, { stage: "301035", phase: "Quest", ...layout });
const nameOf = (state: ScenarioState) => (id: string) => codeName(state.cards[id]?.code ?? id);
const dials = (t: ReturnType<typeof at>, state: ScenarioState = t.state) => scenarioDials(state, t.ctx, codeName);
const dial = (t: ReturnType<typeof at>, id: string, state: ScenarioState = t.state) => dials(t, state).find((one) => one.testID === id);
const clue = (code: string, by = "dh1") => ({ code, by, clue: true as const });
const LOOSE = (code: string) => ({ code, upgraded: true as const });

describe("the Clues dial", () => {
  it("301035:B:3 counts the Clue objectives attached to heroes against the 8, says stage 1B advances at 1, and never warms", () => {
    const none = at();
    expect(dial(none, "aldburg-clues")).toMatchObject({ value: 0, limit: 8, goal: true, label: "Clues", name: "Clue objectives attached to heroes:" });
    expect(dial(none, "aldburg-clues")?.warn).toBeUndefined();
    expect(dial(none, "aldburg-clues")?.note).toBe("0 Clue objectives attached to heroes. Evil Under the Moon advances to the next stage as soon as the players control 1 or more.");
    const two = at({ claimed: [clue("301018"), clue("301019", "dh2")] });
    expect(dial(two, "aldburg-clues")).toMatchObject({ value: 2 });
    expect(dial(two, "aldburg-clues")?.limitWords).toBe("8 Clue objectives in all");
  });

  it("301036:B:1 says how many more Clue objectives the response needs at the end of the round", () => {
    const three = at({ stage: "301036", claimed: [clue("301018"), clue("301019"), clue("301020")] });
    expect(dial(three, "aldburg-clues")?.note).toBe("3 Clue objectives attached to heroes. Gathering Clues: at the end of the round the players may advance with 4 or more Clue objectives (1 more needed).");
    const four = at({ stage: "301036", claimed: [clue("301018"), clue("301019"), clue("301020"), clue("301021")] });
    expect(dial(four, "aldburg-clues")?.note).toContain("at the end of the round the players may advance, with 4 or more Clue objectives");
  });

  it("301037:B:1 and 301037:B:3 give the quest points left on stage 3B, 5 fewer for each Clue, and name a Clue in the staging area as counting for nothing", () => {
    const t = at({ stage: "301037", claimed: [clue("301018"), clue("301019")], staging: [LOOSE("301022")] });
    const stage = t.state.questStage ?? "";
    const points = t.ctx.cards.get("301037")?.questPoints ?? 0;
    expect(points).toBeGreaterThan(10);
    const note = dial(t, "aldburg-clues")?.note ?? "";
    expect(note).toContain(`The Uncertain Dawn has 5 fewer quest points for each, ${points - 10} now. It can be defeated only at the end of the round.`);
    expect(note).toContain("1 Clue in the staging area counts for nothing");
    expect(stage).not.toBe("");
  });

  it("301018:B:1 shows every Clue in its hero's strip as an Objective, a Clue whose side A is an enemy (Prison Key) and one whose side A is an objective (Ruby Cloak-pin) alike", () => {
    const t = at({ claimed: [clue("301018"), clue("301020")] });
    const roles = previewCards(t.state, t.ctx, idOf(t.state, "dh1"), (code) => ({ name: code, source: null }), (id) => id, [], () => null).cards.map((card) => card.role ?? null);
    expect(roles).toEqual([null, "Objective", "Objective"]);
  });

  it("301035:B:3 and 301036:B:1 put the stage line at the foot of the Clues panel, which is the only text of it the screen shows", () => {
    const t = at({ stage: "301036", claimed: [clue("301018")] });
    expect(dial(t, "aldburg-clues")?.foot).toBe("Gathering Clues: at the end of the round the players may advance with 4 or more Clue objectives (3 more needed).");
  });

  it("301018:B:1 draws a Clue under its hero and names it by its side B title", () => {
    const t = at({ claimed: [clue("301022")] });
    const heroes = zoneSelector("play", 0)(t.state).entries.find((one) => one.card.id === idOf(t.state, "dh1"));
    expect(heroes?.attached.map((card) => card.id)).toContain(idOf(t.state, "301022"));
    expect(dial(t, "aldburg-clues")?.lists?.[0]).toEqual({ heading: "Raven Signet Ring", lines: ["On dh1"] });
    expect(aldburgDetail(t.state, idOf(t.state, "301022"), nameOf(t.state))).toBe("A Clue objective attached to dh1, your hero. It counts toward the Clue objectives the players control.");
    const pair = at({ seats: 2, claimed: [clue("301022", "dh3")] });
    expect(dial(pair, "aldburg-clues")?.lists?.[0]?.lines[0]).toContain("Player 2's hero");
    const loose = at({ staging: [LOOSE("301022")] });
    expect(dial(loose, "aldburg-clues")?.lists?.[0]).toEqual({ heading: "Raven Signet Ring", lines: ["In the staging area: counts for nothing"] });
    expect(aldburgDetail(loose.state, idOf(loose.state, "301022"), nameOf(loose.state))).toContain("counts for nothing");
  });
});

describe("Ossian's cap", () => {
  it("301021:A:1 shows the damage Ossian took this round against the Clue objectives, and None with no Clue", () => {
    const none = at({ engaged: [{ code: "301021", seat: 0 }] });
    expect(dial(none, "aldburg-ossian")).toMatchObject({ word: "None", value: 0, label: "Ossian" });
    expect(dial(none, "aldburg-ossian")?.note).toBe("Ossian takes no damage while the players control no Clue objective.");
    const t = at({ engaged: [{ code: "301021", seat: 0 }], claimed: [clue("301018"), clue("301019")] });
    const id = idOf(t.state, "301021");
    expect(dial(t, "aldburg-ossian")).toMatchObject({ value: 0, limit: 2, limitWords: "No more than 2 damage each round: 1 for each Clue objective" });
    const hit = { ...t.state, roundDamage: { [id]: 2 } };
    expect(dial(t, "aldburg-ossian", hit)?.warn?.level).toBe("near");
    expect(dial(t, "aldburg-ossian", hit)?.note).toBe("Ossian took 2 of 2 damage this round (1 for each Clue objective the players control). He takes no more until the round ends.");
    expect(aldburgDetail(t.state, id, nameOf(t.state))).toBe("Takes at most 2 damage each round, 1 for each Clue objective the players control (2 more this round). Immune to player card effects.");
    // Once he flips he is a Clue: no dial.
    expect(dial(at({ claimed: [clue("301021")] }), "aldburg-ossian")).toBeUndefined();
  });
});

describe("Misty Street's held ally", () => {
  it("301029:A:1 and 301029:A:2 say the ally lies facedown and returns ready, never to the hand", () => {
    const t = tableFromLayout(ID, { stage: "301035", phase: "Quest", staging: ["301029"], play: [{ code: "300009", damage: 1 }] }, { extra: ["300009"] });
    const held = resolveRecords(t.state, t.ctx, "301029", "whenRevealed", idOf(t.state, "301029")).state;
    const street = idOf(held, "301029");
    const ally = idOf(held, "300009");
    expect(held.cards[ally]?.zone).toBe("under");
    expect(aldburgHeldMark(held, t.ctx, street)).toMatchObject({ text: "1 held", count: 1 });
    expect(aldburgHeldMark(held, t.ctx, street)?.speech).toContain("held facedown underneath");
    expect(aldburgDetail(held, ally, nameOf(held))).toBe("Held facedown under Misty Street, out of play, your ally. When Misty Street leaves play it returns to its owner's control, faceup and ready.");
    expect(aldburgHeldMark(held, t.ctx, ally)).toBeNull();
    // The host's own preview says the ally returns to its owner's control, faceup and ready, not "back to hand" (Lost in Mirkwood's hands).
    expect(aldburgDetail(held, street, nameOf(held))).toBe("Holds 300009, your ally, facedown. It returns to its owner's control, faceup and ready, when Misty Street leaves play.");

  });
});

describe("Well-lit Hall's cap", () => {
  it("301030:A:1 says a successful quest places at most 3 progress while it is in the staging area, and nothing else", () => {
    const hall = at({ staging: ["301030"] });
    const withCap = hall.state;
    expect(aldburgCapWords(withCap, 5)).toBe("Well-lit Hall allows 3 of the 5 progress on the quest card");
    expect(aldburgCapWords(withCap, 3)).toBeNull();
    expect(aldburgCapWords(at().state, 5)).toBeNull();
  });
});
