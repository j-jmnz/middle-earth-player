// Rules: rr.engaged, rr.damage, rr.explored, rr.attachment-cards, rr.gains, alep.faq-secrets-of-the-old-forest (data/rules/entries.json); ledger lines 307080:A:2, 307081:A:1, 307083:A:1, 307087:A:2, 307103:B:2, 307104:B:1, 307105:B:1.
// What the table says of Secrets of the Old Forest: a location that is also an enemy wherever a card is shown (the portrait, the card's numbers, the reader's label, the preview, the sheets, the spotlight and the last move), Grey Lady Poplar's attachments and Old Man Willow's held allies.
import { describe, expect, it } from "vitest";

import { idOf, legalIntents, opened, send, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { screens } from "../../../test/scenarios/secrets-of-the-old-forest/screens.ts";
import { footOf } from "../canvas/avatars/avatar-foot.ts";
import { avatarStats } from "../cards/avatar/avatar-stats.ts";
import { cardEffects, slotNumbers } from "../cards/card-effects.ts";
import { previewCards } from "../cards/table-preview.ts";
import { rowStats } from "../choice/sheet-parts.ts";
import { sheetFor } from "../choice/sheets.ts";
import { consideredChip, emptyEngagedWord } from "../readouts/haradrim/serpent.ts";
import { scenarioDials } from "../readouts/scenario-dials.ts";
import { buildPlan } from "../spotlight/plan.ts";
import { clashesOf } from "../store/clash.ts";
import { momentOf } from "../store/outcome.ts";
import { ASKS } from "../words/asks/secrets-of-the-old-forest.ts";
import { asksPick } from "../words/asks.ts";
import { bandedKey } from "../canvas/band/stat-band.ts";
import { cardSpeech, type CardSpeechDeps } from "../words/card-speech.ts";

const ID = "secrets-of-the-old-forest";
const [POPLAR, WOODS, WILLOW, VALLEY, SEA, PINES, OAKS, CLAW] = ["307080", "307081", "307083", "307084", "307085", "307086", "307087", "307092"];

const built = (layout: Layout) => tableFromLayout(ID, { phase: "Planning", ...layout });
type Made = ReturnType<typeof built>;
const state = (made: Made) => made.state;
const id = (made: Made, code: string) => idOf(made.state, code);
const nameOf = (made: Made) => (code: string) => made.cards.get(code)?.name ?? code;

const speech = (made: Made, code: string): string => {
  const deps: CardSpeechDeps = {
    nameOf: nameOf(made),
    inactive: () => false,
    facts: { typeOf: (card) => (made.cards.get(card)?.alsoLocation ? "location" : (made.cards.get(card)?.type ?? null)), shipRank: () => null },
    info: (game, seat, cardId) => slotNumbers(game, made.ctx, cardId, seat),
    highlight: { tappable: new Set(), muted: new Set(), picked: new Map(), marks: new Map(), dimOthers: false, share: null } as unknown as CardSpeechDeps["highlight"],
    cards: made.ctx.cards,
    sheet: null,
    peeking: false,
  };
  return cardSpeech(state(made), 0, id(made, code), deps).label;
};
const detail = (made: Made, code: string): string => previewCards(state(made), made.ctx, id(made, code), (printed) => ({ name: printed, source: null, text: null }), (card) => made.cards.get(made.state.cards[card]?.code ?? "")?.name ?? card).cards[0]?.detail ?? "";

const spread = () => built(screens[0]!.layout);

describe("the portrait of a location that is also an enemy (307081:A:1)", () => {
  it("has Threat, Attack and Defense, its progress against its quest points and its engagement cost, staged, engaged and active", () => {
    const made = spread();
    for (const [code, progress] of [[WILLOW!, 3], [SEA!, 2], [PINES!, 1]] as const) {
      const stats = avatarStats(state(made), made.ctx, id(made, code))!;
      expect(stats.kind).toBe("enemy");
      expect(stats.alsoLocation).toBe(true);
      expect(stats.stats.map((one) => one.stat)).toEqual(["threat", "attack", "defense"]);
      expect(stats.progress).toBe(progress);
      expect(stats.questPointsTotal).toBeGreaterThan(0);
      expect(stats.hitPoints).toBeNull();
      expect(footOf(stats, 0, null as never)).toMatchObject({ token: "engagementCost", text: "50" });
    }
  });

  it("is cut from the location's picture, with no title bar of it, and wears its held allies and its chip as badges", () => {
    const made = spread();
    for (const code of [WILLOW!, SEA!, PINES!]) expect(avatarStats(state(made), made.ctx, id(made, code))!.portrait?.layout).toBe("location");
    expect(avatarStats(state(made), made.ctx, id(made, WILLOW!))!.badges).toEqual(["1 held"]);
    expect(avatarStats(state(made), made.ctx, id(made, SEA!))!.badges).toBeUndefined();
    const heart = built(screens[1]!.layout);
    expect(avatarStats(state(heart), heart.ctx, id(heart, POPLAR!))!.badges).toEqual(["Engaged"]);
  });

  it("has a band at the active location's place on a small table, so its pill holds the cost alone", () => {
    const made = spread();
    const banded = bandedKey(state(made), (game, cardId) => avatarStats(game, made.ctx, cardId)).split(",");
    for (const code of [WILLOW!, SEA!, PINES!]) expect(banded).toContain(id(made, code));
  });

  it("leaves a hero as it was", () => {
    const made = spread();
    expect(avatarStats(state(made), made.ctx, made.hero)?.alsoLocation).toBeUndefined();
  });
});

describe("the numbers on the card (307081:A:1)", () => {
  it("draws progress over quest points, Attack and Defense, and the cost where the engagement mark is not", () => {
    const made = spread();
    const staged = slotNumbers(state(made), made.ctx, id(made, WILLOW!));
    expect(staged.questPoints).toBeGreaterThan(0);
    expect(staged.engagement?.cost).toBe(50);
    expect(staged.also).toMatchObject({ cost: 50, defense: 0, engages: false });
    for (const code of [SEA!, PINES!]) {
      const numbers = slotNumbers(state(made), made.ctx, id(made, code));
      expect(numbers.questPoints).toBeGreaterThan(0);
      expect(numbers.also?.cost).toBe(50);
      expect(numbers.also?.attack).toBeGreaterThan(0);
    }
    expect(slotNumbers(state(made), made.ctx, made.hero).also).toBeUndefined();
  });

  it("badges a changed Threat, Attack and engagement cost (Claw Marks, stage 3)", () => {
    const made = built({ staging: [WOODS!, SEA!], attached: [{ code: CLAW!, to: SEA!, encounter: true }] });
    expect(cardEffects(state(made), made.ctx, id(made, SEA!)).stats.map((one) => one.stat)).toEqual(["threat", "attack"]);
    const heart = built({ stage: "307105", staging: [WOODS!, SEA!] });
    expect(cardEffects(state(heart), heart.ctx, id(heart, SEA!)).stats.find((one) => one.stat === "engagementCost")?.value).toBe(30);
    // On the table the pill says the cost, so no chip repeats the change.
    const numbers = slotNumbers(state(heart), heart.ctx, id(heart, SEA!));
    expect(numbers.also?.cost).toBe(30);
    expect(numbers.effects.stats.map((one) => one.stat)).not.toContain("engagementCost");
  });
});

describe("the reader's label and the preview (307081:A:1)", () => {
  it("says both types, the numbers, the progress and what can be done where it lies", () => {
    const made = spread();
    const staged = speech(made, WILLOW!);
    expect(staged).toContain("location and enemy");
    expect(staged).toContain("3 of ");
    expect(staged).toMatch(/\d+ attack/);
    expect(staged).toContain("engagement cost 50");
    expect(staged).toContain("It can be travelled to, or engaged and then attacked");
    const engaged = speech(made, SEA!);
    expect(engaged).toContain("2 of ");
    expect(engaged).toContain("engagement cost 50");
    expect(engaged).toContain("It can be attacked. It cannot be travelled to while it is engaged");
    expect(speech(made, PINES!)).toContain("is engaged with no player");
    expect(detail(made, SEA!)).toMatch(/Location and enemy \(The Living Woods\)\..*engagement cost 50\. Damage on it is placed as progress: 2 of \d+\./);
  });

  it("says the active location is engaged at stage 2 and names the allies Old Man Willow holds", () => {
    const two = built({ stage: "307104", staging: [WOODS!], active: { code: PINES!, progress: 1 } });
    const chip = consideredChip(state(two), id(two, PINES!));
    expect(chip?.chip).toBe("Engaged");
    expect(speech(two, PINES!)).toContain("is also engaged with you: it can be attacked");
    expect(emptyEngagedWord(state(two), 0, () => "Pines and Firs")).toBe("Pines and Firs is engaged with you");
    const made = spread();
    expect(slotNumbers(state(made), made.ctx, id(made, WILLOW!)).under).toMatchObject({ text: "1 held", count: 1, speech: expect.stringContaining("(your ally)") });
    expect(detail(made, WILLOW!)).toContain("facedown, out of play");
  });

  it("names the Forest texts Grey Lady Poplar has (307080:A:2)", () => {
    const made = built(screens[1]!.layout);
    expect(detail(made, POPLAR!)).toContain("has the text of each attached Forest card: Oaks and Ashes, Choking Brambles.");
  });
});

describe("the Poplar dial (307103:B:2, 307104:B:3)", () => {
  const dialOf = (layout: Layout) => {
    const made = built(layout);
    return scenarioDials(state(made), made.ctx, nameOf(made)).find((dial) => dial.id === "poplar");
  };

  it("counts the attached locations against 2 and then 4, and warns 1 short", () => {
    expect(dialOf({ setAside: [POPLAR!] })).toMatchObject({ value: 0, limit: 2, goal: true });
    expect(dialOf({ setAside: [POPLAR!] })?.warn).toBeUndefined();
    const one = dialOf({ setAside: [POPLAR!], attached: [{ code: OAKS!, to: POPLAR!, encounter: true }] });
    expect(one?.warn?.level).toBe("near");
    expect(one?.note).toContain("Attached: Oaks and Ashes.");
    expect(one?.cardId).toBeDefined();
    expect(dialOf({ stage: "307104", setAside: [POPLAR!] })?.limit).toBe(4);
  });

  it("is absent at stage 3", () => {
    expect(dialOf(screens[1]!.layout)).toBeUndefined();
  });
});

describe("the sheets (307081:A:1)", () => {
  it("names both types over the player attack and says the progress under the target", () => {
    const made = built({ phase: "PlayerAttacks", staging: [WOODS!], engaged: [{ code: SEA!, progress: 2 }] });
    const run = opened(made);
    const sheet = sheetFor(run.state, made.ctx, legalIntents(run.state, made.ctx), { card: (card) => card, line: () => null });
    expect(sheet?.kind === "pick" && sheet.title).toBe("Attack an enemy or location");
    const option = sheet?.kind === "pick" ? sheet.options[0] : undefined;
    expect(option && "next" in option && "note" in option.next ? option.next.note : null).toMatch(/Defense 0\. Damage on it is placed as progress: 2 of \d+\./);
    expect(rowStats(run.state, made.ctx, id(made, SEA!), ["questPoints"])).toMatchObject([{ icon: "questPoints" }]);
  });

  it("says the stage number in the ally damage of Oaks and Ashes (307087:A:2)", () => {
    const made = built({ stage: "307104", engaged: [OAKS!], play: ["ally"] });
    const record = made.ctx.effects.find((effect) => effect.id === "307087:forced:2")!;
    const pick = record.instructions[0]!;
    const words = asksPick({ game: state(made), ctx: made.ctx, names: { card: nameOf(made) } as never, instruction: pick, effectId: record.id, source: id(made, OAKS!), amountNow: 2, at: { id: record.id, path: "0", table: ASKS } });
    expect(JSON.stringify(words)).toContain("Choose an ally you control to take 2 damage.");
  });
});

describe("an attack on a location that is also an enemy (307081:A:1)", () => {
  it("is a clash with its quest points as the hearts and its progress as what was there, and the last move says the progress", () => {
    const made = built({ phase: "PlayerAttacks", staging: [WOODS!], engaged: [{ code: VALLEY!, progress: 2 }] });
    const run = opened(made);
    const sent = send(run, { type: "DeclareAttackers", enemyId: id(made, VALLEY!), attackerIds: [made.hero, made.hero2] }, made.ctx);
    const steps = sent.steps.slice(run.steps.length);
    const [clash] = clashesOf(run.state, sent.state, steps, made.ctx.cards);
    expect(clash).toMatchObject({ target: id(made, VALLEY!), damage: 4, marked: 2 });
    expect(clash?.hitPoints).toBeGreaterThan(6);
    const area = { width: 844, height: 390, origin: { x: 0, y: 0 }, safe: { top: 0, right: 0, bottom: 0, left: 0 } };
    const plan = buildPlan({ prev: run.state, next: sent.state, clashes: [clash!], layouts: [], canvas: { width: 600, height: 340 }, card: { w: 50, h: 70 }, area, seq: 1 });
    expect(plan.clashes[0]).toMatchObject({ before: 2, after: 6 });
    const move = momentOf(run.state, sent.state, steps, { card: (card: string) => card, typeOf: (card: string) => made.cards.get(card)?.type ?? null } as never);
    const text = JSON.stringify(move);
    expect(text).toContain("4 progress on");
    expect(text).not.toContain("No damage");
  });
});
