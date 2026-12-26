// Rules: rr.victory, rr.forced, alep.turncoat-characters (data/rules/entries.json); ledger lines 308017:A:1, 308019:A:2, 308020:B:3, 308022:B:2, 308023:A:1 to B:3, 308035:B:2 (docs/scenarios/fell-summer/strange-news-in-bree.md, Table).
// What the table says of Strange News in Bree's pieces: the Town dial, the Schemes dial, the cards under Thieves in the Night with their owners, a turned ally, and Bree Crowd's chip. The engine decided each number; nothing here changes one.
import { describe, expect, it } from "vitest";

import { turnCard } from "../../rules/families/alep-standalone/mirror/ring.ts";
import { idOf, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { dungeonDetail } from "../cards/dungeon-preview.ts";
import { mirrorMark } from "../cards/alep/mirror-mark.ts";
import { breeDials, breeStashMark } from "../readouts/fell-summer/bree.ts";
import { dialTap } from "../readouts/dials.ts";
import { consideredChip } from "../readouts/haradrim/serpent.ts";
import { ASKS } from "../words/asks/strange-news-in-bree.ts";
import { asksOption, asksPick, type AskFacts } from "../words/asks.ts";
import { effectById } from "../../rules/windows/listen.ts";
import { settle } from "../../rules/engine/machine.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";

const at = (layout: Layout = {}) => {
  const made = tableFromLayout("strange-news-in-bree", { stage: "308035", ...layout }, { round: 2, extra: ["01013", "01042"] });
  return made;
};
type Table = ReturnType<typeof at>;
// The card of the code with these fields: progress on it, the other side up ("308023~back"), its owner.
const set = <T extends Table>(t: T, code: string, fields: Partial<Table["state"]["cards"][string]>): T => {
  const id = idOf(t.state, code);
  return { ...t, state: { ...t.state, cards: { ...t.state.cards, [id]: { ...t.state.cards[id]!, ...fields } } } };
};
const nameOf = (t: Table) => (id: string) => t.ctx.cards.get(t.state.cards[id]?.code.replace(/~turned$/, "") ?? id)?.name ?? id;

describe("Control the Town", () => {
  it("shows the side that is up and its progress of 10, and warns near the flip", () => {
    const t = set(at({ staging: ["308023"] }), "308023", { progress: 2 });
    const [town] = breeDials(t.state, t.ctx);
    expect(town).toMatchObject({ testID: "bree-town", label: "Bree", value: 2, limit: 10 });
    expect(town?.warn?.words).toContain("At 0 Control the Town flips");
    // A goal dial keeps the accent whatever it warns, so it is no goal dial while the warning is due.
    expect(town?.goal).toBeUndefined();
    expect(town?.lists?.[0]).toEqual({ heading: "Warning", lines: [town?.warn?.words] });
    expect(dialTap(town!)).toBe("panel");
    const calm = set(at({ staging: ["308023"] }), "308023", { progress: 8 });
    expect(breeDials(calm.state, calm.ctx)[0]).toMatchObject({ goal: true, limitWords: "The town holds at most 10 progress" });
    expect(breeDials(calm.state, calm.ctx)[0]?.warn).toBeUndefined();
    expect(breeDials({ ...t.state, scenarioId: "other" }, t.ctx)).toEqual([]);
  });

  it("says the Wolf-cult side, and that it cannot be flipped while Tribute to Gaur is in play", () => {
    const t = set(at({ staging: ["308023", "308020"] }), "308023", { face: "B", progress: 11 });
    const [town] = breeDials(settle(t.state, t.ctx, []), t.ctx);
    expect(town).toMatchObject({ label: "Wolf-cult", value: 11 });
    expect(town?.note).toContain("cannot be flipped while Tribute to Gaur is in play");
    expect(town?.goal).toBeUndefined();
    expect(town?.warn?.words).toBe("The Wolf-cult controls the town. Tribute to Gaur stops it from flipping back.");
  });
});

describe("the Scheme deck", () => {
  it("counts the Scheme side quests defeated against 3 until stage 3", () => {
    const t = at({ victory: ["308014"] });
    const schemes = breeDials(t.state, t.ctx).find((dial) => dial.id === "bree-schemes");
    expect(schemes).toMatchObject({ value: 1, limit: 3, pile: "victory" });
    expect(schemes?.note).toContain("At 3 in the victory display");
    expect(breeDials(at({ piles: { sideQuestDeck: ["308012", "308013"] } }).state, t.ctx).find((dial) => dial.id === "bree-schemes")?.note).toContain("2 cards are left");
    const last = at({ stage: "308036" });
    expect(breeDials(last.state, last.ctx).map((dial) => dial.id)).not.toContain("bree-schemes");
  });
});

describe("Thieves in the Night", () => {
  it("pills the cards held under it and names each with its owner", () => {
    const base = at({ seats: 2, staging: ["308017"], under: [{ code: "01013", to: "308017", up: true }, { code: "01042", to: "308017", up: true }] });
    const t = set(set(base, "01013", { owner: 0 }), "01042", { owner: 1 });
    const thieves = idOf(t.state, "308017");
    expect(breeStashMark(t.state, t.ctx, thieves)).toMatchObject({ text: "2 held", count: 2 });
    const detail = dungeonDetail(t.state, t.ctx, thieves, nameOf(t));
    expect(detail).toContain("Player 1's");
    expect(detail).toContain("Player 2's");
  });
});

describe("a turned ally", () => {
  it("wears the Turncoat pill and says whom it fights", () => {
    const t = at({ play: ["01013"] });
    const id = idOf(t.state, "01013");
    const state = turnCard(t.state, id, t.ctx, []);
    expect(mirrorMark(state, id)?.text).toBe("Turncoat");
    expect(dungeonDetail(state, t.ctx, id, nameOf(t))).toContain("an enemy engaged with you");
    expect(mirrorMark(t.state, id)).toBeNull();
  });
});

describe("Bree Crowd", () => {
  const chip = (threat: number) => {
    const t = set(at({ staging: ["308022"], threat: [threat, threat] }), "308022", { code: "308022~back", face: "B" });
    return consideredChip(settle(syncConstants(t.state, t.ctx), t.ctx, []), idOf(t.state, "308022~back"));
  };

  it("chips the players it is considered engaged with, from a threat of 35", () => {
    expect(chip(36)?.chip).toBeTruthy();
    expect(chip(20)).toBeNull();
  });
});

describe("the choices on the real windows", () => {
  const facts = (t: Table, effect: string, pick: number, source: string): AskFacts => ({
    game: t.state, ctx: t.ctx, names: { card: nameOf(t), code: (code) => t.ctx.cards.get(code)?.name ?? code }, instruction: effectById(t.ctx, effect)!.instructions[pick]!, effectId: effect, source: idOf(t.state, source),
  });

  it("names the tied ally's owner for the first player (308012:A:1)", () => {
    const t = at({ seats: 2, staging: ["308012"] });
    const words = asksPick({ ...facts(t, "308012:whenRevealed:1", 0, "308012"), instruction: { verb: "BreeTurnCostliest", seat: 1 } }, ASKS);
    expect(words?.prompt).toContain("Player 2's");
  });

  it("warns on the row that destroys Wolfsbane Jack (308020:B:3)", () => {
    const t = set(at({ play: ["308020"], staging: ["308024"] }), "308020", { code: "308020~back", face: "B", damage: 3 });
    const a = { ...facts(t, "308024:forced:1", 0, "308024"), instruction: { verb: "Pick", pick: { type: "character", control: "you" } } as const };
    const jack = idOf(t.state, "308020~back");
    const words = asksPick({ ...a, options: [jack] }, ASKS);
    expect(words?.cautions?.[jack]).toContain("the players lose the game");
    const high = (made: Table) => ({ ...made.state, seats: made.state.seats.map((seat) => ({ ...seat, threat: 49 })) as unknown as Table["state"]["seats"] });
    const solo = at({ play: ["308020"] });
    expect(asksOption({ ...facts(solo, "308013:forced:1", 0, "308020"), game: high(solo) }, "threat", ASKS)?.caution).toBe("Tap again: your threat reaches 50 and the game is lost");
    const two = at({ seats: 2, play: ["308020"] });
    expect(asksOption({ ...facts(two, "308013:forced:1", 0, "308020"), game: high(two) }, "threat", ASKS)?.caution).toBe("Tap again: your threat reaches 50 and you are eliminated");
    expect(asksOption({ ...facts(t, "308035:forced:1", 0, "308035"), game: { ...t.state, seats: t.state.seats.map((seat) => ({ ...seat, threat: 49 })) as unknown as Table["state"]["seats"] } }, "threat", ASKS)?.caution).toContain("eliminates you");
  });
});
