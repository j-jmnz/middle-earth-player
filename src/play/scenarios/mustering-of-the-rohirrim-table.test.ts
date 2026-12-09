// Rules: rr.damage, rr.constant-ability, rr.reveal, rr.objective-cards (data/rules/entries.json); ledger lines 305168:A:1, 305168:A:2, 305179:A:1, 305180:B:2, 305165:B:1, 305167:B:1, 305157:A:1 (docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Table).
// What the table says of Mustering of the Rohirrim's pieces: the Massing, Mustering and Foes dials with their panels and warnings, the preview of Massing at the Isen, the beats of a Massing reveal, a flip, an engagement and Bitter Betrayal, and the Defeat note.
// The engine decided each number; nothing here changes one. No control types damage, resources, threat, progress or life.
import { describe, expect, it } from "vitest";

import { printedOf } from "../../rules/core/printed.ts";
import { moveCard } from "../../rules/core/zones.ts";
import { updateCard, type ScenarioState } from "../../rules/core/state.ts";
import { idOf, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

import { ASKS } from "../words/asks/mustering-of-the-rohirrim.ts";
import { dungeonDetail } from "../cards/dungeon-preview.ts";
import { slotNumbers } from "../cards/card-effects.ts";
import { sheetFor } from "../choice/sheets.ts";
import { massingBeats } from "../readouts/eorl/massing.ts";
import { scenarioDials } from "../readouts/scenario-dials.ts";

const ID = "mustering-of-the-rohirrim";
const ISEN = "305168";
const MASSING = ["305155", "305156", "305157", "305158", "305159"];
const ASSASSINS = ["305161", "305162", "305163"];
const at = (layout: Layout = {}) => tableFromLayout(ID, { stage: "305180", phase: "Encounter", ...layout });
type Table = ReturnType<typeof at>;
const nameOf = (t: Table) => (code: string) => t.cards.get(code)?.name ?? code;
const dialsOf = (t: Table) => scenarioDials(t.state, t.ctx, nameOf(t));
const massing = (t: Table) => dialsOf(t).find((one) => one.testID === "massing-tokens");
const mustering = (t: Table) => dialsOf(t).find((one) => one.testID === "mustering-quests");
const foes = (t: Table) => dialsOf(t).find((one) => one.testID === "mustering-foes");
const cardName = (t: Table, state: ScenarioState) => (id: string) => t.cards.get(state.cards[id]?.code ?? "")?.name ?? id;

describe("the Massing dial (305168:A:2)", () => {
  it("counts the damage tokens against 5 and the Massing cards left, plain below 4", () => {
    const t = at({ staging: [{ code: ISEN, damage: 2 }], setAside: [...MASSING, ...ASSASSINS] });
    expect(massing(t)).toMatchObject({ label: "Massing", value: 2, limit: 5, word: "2", limitWords: "5 tokens reveal a Massing card" });
    expect(massing(t)?.warn).toBeUndefined();
    expect(massing(t)?.lists).toEqual([
      { heading: "Damage tokens", lines: ["2 of 5. Each round ends with +1 token here (Forced)"] },
      { heading: "Massing cards left", lines: ["5"] },
      { heading: "At 5 tokens", lines: ["5 tokens come off and 1 Massing card is revealed"] },
    ]);
    expect(massing(t)?.note).toBe("2 of 5 damage tokens on Massing at the Isen. At 5 tokens, all 5 come off and 1 Massing card is revealed. 5 Massing cards left.");
  });

  it("warms at 4 tokens and says 1 more reveals a Massing card", () => {
    const t = at({ staging: [{ code: ISEN, damage: 4 }], setAside: MASSING.slice(0, 1) });
    // The Warning leads the panel; the next token is due by the end of the round (305168:A:1).
    expect(massing(t)?.lists?.map((list) => list.heading)).toEqual(["Warning", "Damage tokens", "Massing cards left", "At 5 tokens"]);
    expect(massing(t)?.lists?.[1]?.lines).toEqual(["4 of 5. The end of this round adds the 5th at the latest"]);
    expect(massing(t)?.warn).toEqual({ level: "near", words: "4 tokens on Massing at the Isen. 1 more token reveals a Massing card (1 Massing card left)." });
  });

  it("burns while no Massing card is left, saying the players lose at 5 tokens", () => {
    const t = at({ staging: [{ code: ISEN, damage: 3 }], setAside: ASSASSINS });
    expect(massing(t)?.warn).toEqual({ level: "critical", words: "No Massing card is left. When Massing at the Isen reaches 5 tokens (now 3) the players lose the game." });
    expect(massing(t)?.warms).toBe(true);
  });

  it("is empty in any other scenario", () => {
    const other = tableFromLayout("the-aldburg-plot", { stage: "301035", phase: "Quest" });
    expect(scenarioDials(other.state, other.ctx, (code) => code).some((one) => one.testID?.startsWith("massing") || one.testID?.startsWith("mustering"))).toBe(false);
  });

  it("305168:A:1 says the count and the cards left in the preview of Massing at the Isen, and the Defeat note says the loss", () => {
    const t = at({ staging: [{ code: ISEN, damage: 3 }], setAside: MASSING.slice(0, 2) });
    expect(dungeonDetail(t.state, t.ctx, idOf(t.state, ISEN), nameOf(t))).toContain("3 of 5 damage tokens on Massing at the Isen.");
    const lost: ScenarioState = { ...t.state, lost: true, lossReason: "The Massing deck was empty when Massing at the Isen called for a card" };
    const sheet = sheetFor(lost, t.ctx, [], { card: cardName(t, lost), line: (id: string) => id } as never);
    expect(sheet).toMatchObject({ kind: "outcome", title: "Defeat" });
    expect((sheet as { note: string }).note).toContain("no Massing card was left to reveal");
    const other = sheetFor({ ...t.state, lost: true, lossReason: "Some other reason" }, t.ctx, [], { card: cardName(t, t.state), line: (id: string) => id } as never);
    expect((other as { note: string }).note).not.toContain("Massing");
  });
});

describe("the Mustering dial (305180:B:2)", () => {
  it("counts the flipped side quests and lists them by where each is", () => {
    const t = at({ staging: [ISEN, { code: "305167", upgraded: true }], play: [{ code: "305165", upgraded: true }], setAside: ["305166"] });
    expect(mustering(t)).toMatchObject({ label: "Mustering", value: 2, limit: 3, goal: true, word: "2/3" });
    const lists = mustering(t)?.lists ?? [];
    expect(lists.map((list) => list.heading)).toEqual(["Flipped, an objective in play", "Set aside"]);
    expect(lists[0]?.lines).toHaveLength(2);
    expect(lists[0]?.lines.join("|")).toMatch(/Host of Rohan.*\|Devoted Determination/);
    expect(lists[1]?.lines).toEqual(["Road to Ruin (flips to Folcwine)"]);
  });

  it("is not on the table at stage 1, where the side quests are not in play yet", () => {
    const t = at({ stage: "305179", staging: [ISEN, "305170"], setAside: ["305165", "305166", "305167"] });
    expect(mustering(t)).toBeUndefined();
    expect(dialsOf(t).map((one) => one.testID)).toEqual(["massing-tokens", "mustering-foes"]);
  });

  it("captions the dial \"Quests\" and names what each set-aside side quest flips to", () => {
    const t = at({ staging: [ISEN], setAside: ["305165", "305166", "305167"] });
    expect(mustering(t)).toMatchObject({ short: "Quests" });
    expect(mustering(t)?.lists).toEqual([{ heading: "Set aside", lines: ["Assassin at Edoras (flips to Host of Rohan)", "Road to Ruin (flips to Folcwine)", "Winter in Westemnet (flips to Devoted Determination)"] }]);
  });

  it("says where a flipped objective is: on a hero, in the staging area, or in the play area", () => {
    const solo = at({ staging: [ISEN, { code: "305167", upgraded: true }], play: [{ code: "305165", upgraded: true }], setAside: ["305166"] });
    const lines = mustering(solo)?.lists?.find((list) => list.heading === "Flipped, an objective in play")?.lines.join("|") ?? "";
    expect(lines).toContain("Devoted Determination (staging area)");
    expect(lines).toContain("Host of Rohan (your play area)");
  });

  it("shows a side quest in play with its progress and the others set aside at stage 2", () => {
    const t = at({ stage: "305180", staging: [ISEN, { code: "305166", progress: 2 }], setAside: ["305165", "305167"] });
    expect(mustering(t)).toMatchObject({ value: 0, word: "0/3" });
    expect(mustering(t)?.lists?.[0]?.heading).toBe("Set aside");
    const inPlay = mustering(t)?.lists?.find((list) => list.heading === "In play");
    expect(inPlay?.lines[0]).toMatch(/^Road to Ruin \(2 of \d+ progress\)$/);
  });
});

describe("the Foes dial (305161:A:1, 305170:A:1)", () => {
  it("lists the Assassins set aside or in play and the Traitors with the player each is engaged with", () => {
    const t = at({ seats: 2, stage: "305181", staging: [ISEN, "305161"], engaged: [{ code: "305170", seat: 1 }], setAside: ASSASSINS.slice(1) });
    expect(foes(t)).toMatchObject({ label: "Foes", value: 2, word: "2" });
    expect(foes(t)?.lists).toEqual([
      { heading: "Assassins in play", lines: ["Curuwyn the Whisperer (staging area)"] },
      { heading: "Assassins set aside", lines: ["Felberen Scion of Freca", "Smeóhbrand Rogue of Orthanc"] },
      { heading: "Traitors in play", lines: ["Aldburg Provocateur (engaged with Player 2)"] },
    ]);
  });

  it("folds into the Mustering panel with two seats at stage 2, where five dials do not fit a 667 pt bar", () => {
    const layout: Layout = { staging: [ISEN, "305161"], engaged: [{ code: "305170", seat: 1 }], setAside: ["305165", "305166", "305167", ...ASSASSINS.slice(1)] };
    const two = at({ ...layout, seats: 2 });
    expect(dialsOf(two).map((one) => one.testID)).toEqual(["massing-tokens", "mustering-quests"]);
    const panel = mustering(two);
    expect(panel).toMatchObject({ title: "Side quests, Traitors and Assassins", value: 0 });
    expect(panel?.lists?.map((list) => list.heading)).toEqual(["Set aside", "Assassins in play", "Assassins set aside", "Traitors in play"]);
    expect(panel?.note).toContain("2 Traitors and Assassins in play");
    expect(panel?.said, "the spoken note holds the Foes count the folded dial no longer shows").toContain("2 Traitors and Assassins in play");
    expect(panel?.said).toContain("Traitors in play: Aldburg Provocateur (engaged with Player 2)");
    // Solo four dials fit: the Foes dial stays.
    expect(dialsOf(at({ ...layout, engaged: [{ code: "305170", seat: 0 }] })).map((one) => one.testID)).toEqual(["massing-tokens", "mustering-quests", "mustering-foes"]);
  });

  it("says no Traitor is in play when none is", () => {
    const t = at({ setAside: ASSASSINS });
    expect(foes(t)?.lists?.at(-1)).toEqual({ heading: "Traitors in play", lines: ["None"] });
    expect(foes(t)?.value).toBe(0);
  });
});

describe("the beats of a move (305168:A:2, 305180:B:2, 305161:A:1, 305157:A:1)", () => {
  it("tells a Massing card revealed and the loss for none", () => {
    const t = at({ staging: [{ code: ISEN, damage: 5 }], setAside: MASSING.slice(0, 2) });
    const revealed = idOf(t.state, MASSING[0] ?? "");
    const after = moveCard(t.state, revealed, { zone: "staging" });
    expect(massingBeats(t.state, after, cardName(t, after))).toEqual([{ rank: 2, title: "Massing at the Isen", tone: "bad", lines: ["5 tokens off. Raven Clan Warchief was revealed from the Massing deck. 1 Massing card left."] }]);
    const lost: ScenarioState = { ...t.state, lost: true, lossReason: "The Massing deck was empty when Massing at the Isen called for a card" };
    expect(massingBeats(t.state, lost, cardName(t, lost))[0]?.lines).toEqual(["No card left. 5 tokens came off Massing at the Isen and no Massing card was left to reveal."]);
    expect(massingBeats(t.state, t.state, cardName(t, t.state))).toEqual([]);
  });

  it("tells a side quest that flipped and stays in play, by the name and the kind its side B prints", () => {
    const told = (code: string) => {
      const t = at({ staging: [ISEN, code] });
      const after = updateCard(t.state, idOf(t.state, code), { face: "B" });
      const backOf = (cardId: string) => printedOf(t.ctx.cards, after.cards[cardId]?.code ?? "").back;
      return massingBeats(t.state, after, cardName(t, after), backOf);
    };
    expect(told("305165")).toEqual([{ rank: 7, title: "Mustering side quests", tone: "good", lines: ["Defeated. Host of Rohan stays in play as an objective ally under the first player's control."] }]);
    expect(told("305166")[0]?.lines).toEqual(["Defeated. Folcwine stays in play as a Mount objective."]);
    expect(told("305167")[0]?.lines).toEqual(["Defeated. Devoted Determination stays in play as a Condition objective."]);
  });

  it("tells a Traitor that engages and one that moves to another player", () => {
    const t = at({ seats: 2, staging: [ISEN, "305170"] });
    const id = idOf(t.state, "305170");
    const first = updateCard(moveCard(t.state, id, { zone: "engaged", seat: 0 }), id, { controller: 0 });
    expect(massingBeats(t.state, first, cardName(t, first))[0]?.lines).toEqual(["Aldburg Provocateur engages Player 1"]);
    const second = updateCard(moveCard(first, id, { zone: "engaged", seat: 1 }), id, { controller: 1 });
    expect(massingBeats(first, second, cardName(t, second))[0]?.lines).toEqual(["Aldburg Provocateur leaves Player 1 and engages Player 2"]);
  });

  it("tells Bitter Betrayal's ally turning on its controller and leaving the game, only in the intents that reveal or resolve it", () => {
    const t = at({ play: ["01040"], staging: [ISEN], setAside: [MASSING[2] ?? ""] });
    const id = idOf(t.state, "01040");
    const betrayal = idOf(t.state, "305157");
    // The reveal: Bitter Betrayal leaves the Massing deck and the ally turns in the same intent.
    const turned = moveCard(moveCard(t.state, betrayal, { zone: "staging" }), id, { zone: "staging" });
    const told = massingBeats(t.state, turned, cardName(t, turned));
    expect(told.map((beat) => beat.title)).toEqual(["Massing at the Isen", "Bitter Betrayal"]);
    // The strip draws one row of about 38 characters with the title: the reveal's lead sentence says an ally turned, and is short enough to read whole.
    expect(told[0]?.lines[0]).toMatch(/^An ally turned\. Bitter Betrayal was revealed/);
    expect(`${told[0]?.title} · An ally turned.`.length).toBeLessThanOrEqual(38);
    expect(told[1]?.lines[0]).toContain("turns on you and lies in the staging area as an enemy");
    // Its attack resolves in a later intent, while its frame still waits on the stack: the ally leaves the game.
    const frame = { frame: "reveal", cardId: betrayal, seat: 0, peril: false, data: { kind: "reveal", hide: null, surge: false } } as ScenarioState["stack"][number];
    const waiting: ScenarioState = { ...turned, stack: [frame] };
    const gone = moveCard(waiting, id, { zone: "removed" });
    expect(massingBeats(waiting, gone, cardName(t, gone))[0]?.lines[0]).toContain("is removed from the game");
  });

  it("tells no Bitter Betrayal line when another card moves an ally into the staging area or out of it", () => {
    const t = at({ play: ["01040"], staging: [ISEN] });
    const id = idOf(t.state, "01040");
    const turned = moveCard(t.state, id, { zone: "staging" });
    expect(massingBeats(t.state, turned, cardName(t, turned))).toEqual([]);
    const gone = moveCard(turned, id, { zone: "removed" });
    expect(massingBeats(turned, gone, cardName(t, gone))).toEqual([]);
  });
});

describe("the strip of a flipped side quest (305167:B:1)", () => {
  it("wears no quest progress strip once it is an objective, and still wears one as a side quest", () => {
    const flipped = at({ staging: [ISEN, { code: "305167", upgraded: true }], setAside: ["305165", "305166"] });
    expect(slotNumbers(flipped.state, flipped.ctx, idOf(flipped.state, "305167")).questPoints).toBeNull();
    const quest = at({ staging: [ISEN, "305167"], setAside: ["305165", "305166"] });
    expect(slotNumbers(quest.state, quest.ctx, idOf(quest.state, "305167")).questPoints).not.toBeNull();
  });
});

describe("the words of the choice sheets", () => {
  it("titles a tie sheet short, the count it is tied on in the note", () => {
    for (const [key, count] of [["305161:forced:1 @0 EngageSeatBy", "threat"], ["305162:forced:1 @0 EngageSeatBy", "cards in hand"], ["305163:forced:1 @0 EngageSeatBy", "characters in play"]] as const) {
      expect(ASKS[key]?.title).toBe("Tie: choose a player");
      expect(ASKS[key]?.note).toContain(`tied on ${count}`);
    }
  });

  it("words the Setup search alone: the sheet does not repeat the stage's Setup text after it", () => {
    expect(ASKS["305179:setup:1 @0.0 SearchMove"]?.bare).toBe(true);
  });
});
