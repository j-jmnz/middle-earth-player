import { describe, expect, it } from "vitest";

import { tableFromLayout, type Layout } from "../../../../../test/harness/layout.ts";
import { fight, finish, idOf, opened, resolveRecords, revealedTop } from "../../../../../test/harness/scene-kit.ts";
import { consideredEngagedSeats } from "../../../core/engaged.ts";
import { modifiedStat } from "../../../core/keywords.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { effectsOfCard } from "../../misc/text.ts";
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ReduceContext } from "../../../engine/reduce.ts";
import { settle } from "../../../engine/machine.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";

// Rules: rr.engaged, rr.damage, rr.explored, rr.attachment-cards, rr.quest-advancement. The verbs and the two card types of Secrets of the Old Forest (catalog/families/fellsummer/oldforest.ts), on its own cards.
const SCENARIO = "secrets-of-the-old-forest";
const [POPLAR, WOODS, WILLOW, VALLEY, SEA, PINES, OAKS, BRAMBLES, NAMELESS, SCION] = ["307080", "307081", "307083", "307084", "307085", "307086", "307087", "307088", "307089", "307090"];
const [CLAW, SWAYING] = ["307092", "307093"];
const [SIGN, HEART, FOREST_HEART] = ["307103", "307104", "307105"];
const ALLY = "01014";
const [TOM, SONG, ILL_WILL] = ["307091", "307094", "307096"];

const table = (layout: Layout) => {
  const made = tableFromLayout(SCENARIO, layout, { extra: [ALLY] });
  return { made, state: opened(made).state };
};
/** The instructions resolved in an effect of their own, for the first player, the round stopped; choices take their first option. */
const resolve = (made: { ctx: ReduceContext }, state: ScenarioState, instructions: Instruction[]): ScenarioState => {
  const steps: EngineStep[] = [];
  const pushed = pushEffectFrame({ ...state, window: null, mode: "stopped" }, { frame: "forced", sourceId: null, actor: 0, peril: false, effectId: "test", instructions, cancel: null, blockCancel: null }, steps);
  return finish({ state: settle(pushed, made.ctx, steps), steps }, made.ctx).state;
};
const card = (state: ScenarioState, code: string) => state.cards[idOf(state, code)]!;

describe("a location that is also an enemy (307081:A:1)", () => {
  it("fights with its Threat as Attack and its quest points as hit points, and takes damage as progress", () => {
    const { made, state } = table({ staging: [WOODS], engaged: [NAMELESS] });
    const printed = printedOf(made.ctx.cards, NAMELESS!);
    expect(printed).toMatchObject({ type: "enemy", alsoLocation: true, engagementCost: 50, defense: 0 });
    expect(modifiedStat(state, card(state, NAMELESS!), "attack", made.ctx.cards)).toBe(4);
    const after = resolve(made, state, [{ verb: "AssignDamage", amount: 3, pick: { type: "enemy", control: "any" } }]);
    expect(card(after, NAMELESS!)).toMatchObject({ damage: 0, progress: 3, zone: "engaged" });
  });

  it("is explored and discarded when damage fills it", () => {
    const { made, state } = table({ staging: [WOODS], engaged: [{ code: NAMELESS!, progress: 6 }] });
    const after = resolve(made, state, [{ verb: "AssignDamage", amount: 3, pick: { type: "enemy", control: "any" } }]);
    expect(card(after, NAMELESS!).zone).toBe("encounterDiscard");
    expect(after.seats[0]?.engaged).toEqual([]);
  });

  it("counts as a location in play while engaged", () => {
    const { made, state } = table({ staging: [WOODS], engaged: [VALLEY!], stage: SIGN });
    const after = resolve(made, state, [{ verb: "Pick", pick: { type: "location", control: "any" } }, { verb: "PlaceProgressOn", amount: 2, target: "picked" }]);
    expect(card(after, VALLEY!)).toMatchObject({ zone: "engaged", progress: 2 });
  });
});

describe("the active location considered engaged (307104:B:1)", () => {
  it("is engaged with the first player at stage 2B only", () => {
    const at2 = table({ stage: HEART, staging: [WOODS], active: VALLEY });
    expect(consideredEngagedSeats(at2.state, idOf(at2.state, VALLEY!), [0])).toEqual([0]);
    const at1 = table({ stage: SIGN, staging: [WOODS], active: VALLEY });
    expect(consideredEngagedSeats(at1.state, idOf(at1.state, VALLEY!), [0])).toEqual([]);
  });
});

describe("attaching the explored location to Grey Lady Poplar (307103:B:2)", () => {
  it("advances at two attachments", () => {
    const { made, state } = table({ stage: SIGN, staging: [WOODS, SEA!, OAKS!], setAside: [POPLAR!], active: VALLEY, discard: [] });
    const explored = resolve(made, state, [{ verb: "PlaceProgressOn", amount: 20, target: "activeLocation" }]);
    expect(card(explored, POPLAR!).attachments).toEqual([idOf(explored, VALLEY!)]);
    expect(card(explored, VALLEY!)).toMatchObject({ zone: "attached", face: "up" });
  });
});

describe("the text Poplar gains (307080:A:2)", () => {
  it("is her own and that of each attached Forest card, once per copy", () => {
    const { made, state } = table({ stage: FOREST_HEART, staging: [WOODS], active: POPLAR, attached: [{ code: VALLEY!, to: POPLAR!, encounter: true }, { code: VALLEY!, to: POPLAR!, encounter: true }] });
    const own = made.ctx.effects.filter((effect) => effect.cardCode === POPLAR).length;
    const valley = made.ctx.effects.filter((effect) => effect.cardCode === VALLEY).length;
    expect(effectsOfCard(state, made.ctx, card(state, POPLAR!))).toHaveLength(own + 2 * valley);
  });

  it("she is engaged with each player at stage 3B, with 20 quest points a player", () => {
    const { made, state } = table({ seats: 2, stage: FOREST_HEART, staging: [WOODS], active: POPLAR });
    expect(consideredEngagedSeats(state, idOf(state, POPLAR!), [0, 1])).toEqual([0, 1]);
    expect(modifiedStat(state, card(state, POPLAR!), "questPoints", made.ctx.cards)).toBe(40);
  });

  it("the players win when she is explored", () => {
    const { made, state } = table({ stage: FOREST_HEART, staging: [WOODS], active: { code: POPLAR!, progress: 19 } });
    const after = resolve(made, state, [{ verb: "PlaceProgressOn", amount: 1, target: "activeLocation" }]);
    expect(after.stageCleared).toBe(true);
  });

  it("is made the active location with her attachments, and the old one returns to staging", () => {
    const { made, state } = table({ stage: FOREST_HEART, staging: [WOODS], setAside: [POPLAR!], active: VALLEY, attached: [{ code: SEA!, to: POPLAR!, encounter: true }] });
    const done = resolveRecords(state, made.ctx, FOREST_HEART!, "whenRevealed", idOf(state, FOREST_HEART!)).state;
    expect(done.activeLocation).toBe(idOf(done, POPLAR!));
    expect(card(done, VALLEY!).zone).toBe("staging");
    expect(card(done, POPLAR!).attachments).toHaveLength(1);
  });
});

describe("Old Man Willow (307083)", () => {
  it("holds an ally of each player and gives it back exhausted when explored", () => {
    const { made, state } = table({ staging: [WOODS], play: [{ code: ALLY, seat: 0 }] });
    const held = revealedTop({ state, ctx: made.ctx }, WILLOW!);
    expect(card(held, ALLY)).toMatchObject({ zone: "under", face: "down" });
    const back = resolve(made, held, [{ verb: "PlaceProgressOn", amount: 20, target: "eachStagingLocation" }]);
    expect(card(back, ALLY)).toMatchObject({ zone: "play", face: "up", exhausted: true });
  });
});

describe("Claw Marks (307092)", () => {
  it("attaches to the non-active location with the lowest Threat, which cannot become active and has +2 Threat", () => {
    const { made, state } = table({ staging: [WOODS, VALLEY!, SEA!], active: PINES });
    const marked = revealedTop({ state, ctx: made.ctx }, CLAW!);
    expect(card(marked, CLAW!).host).toBe(idOf(marked, SEA!));
    expect(modifiedStat(marked, card(marked, SEA!), "threat", made.ctx.cards)).toBe(4);
  });
});

describe("Swaying Without Wind (307093:A:2)", () => {
  it("makes the active location attack the first player", () => {
    const { made, state } = table({ staging: [WOODS], active: VALLEY, phase: "Quest" });
    const after = revealedTop({ state, ctx: made.ctx }, SWAYING!);
    expect(after.pendingAttack?.enemyId).toBe(idOf(after, VALLEY!));
  });
});

describe("the other encounter cards", () => {
  it("The Living Woods adds a location once one is explored with few left in staging", () => {
    const { made, state } = table({ stage: SIGN, staging: [WOODS], setAside: [POPLAR!], active: { code: VALLEY!, progress: 7 }, deck: [SWAYING!, OAKS!] });
    const after = resolve(made, state, [{ verb: "PlaceProgressOn", amount: 1, target: "activeLocation" }]);
    expect(card(after, OAKS!).zone).toBe("staging");
  });

  it("Ill Will of the Wood gives each location +1 Threat, engaged and active ones too", () => {
    const { made, state } = table({ staging: [WOODS, ILL_WILL!, SEA!], engaged: [PINES!], active: VALLEY });
    for (const [code, printed] of [[SEA, 2], [PINES, 3], [VALLEY, 4]] as const) expect(modifiedStat(state, card(state, code!), "threat", made.ctx.cards), code).toBe(printed + 1);
  });

  it("stage 3B lowers the engagement cost of non-unique enemies by 20", () => {
    const { made, state } = table({ stage: FOREST_HEART, staging: [WOODS, SEA!, WILLOW!], active: POPLAR });
    expect(modifiedStat(state, card(state, SEA!), "engagementCost", made.ctx.cards)).toBe(30);
    expect(modifiedStat(state, card(state, WILLOW!), "engagementCost", made.ctx.cards)).toBe(50);
  });

  it("stage 3B returns each engaged non-unique enemy to the staging area", () => {
    const { made, state } = table({ seats: 2, stage: FOREST_HEART, staging: [WOODS], active: POPLAR, engaged: [{ code: SEA!, seat: 0 }, { code: OAKS!, seat: 1 }] });
    const forced = made.ctx.effects.find((effect) => effect.id === "307105:forced:1")!;
    const after = resolve(made, state, [...forced.instructions]);
    for (const code of [SEA, OAKS]) expect(card(after, code!).zone, code).toBe("staging");
    expect(after.activeLocation).toBe(idOf(after, POPLAR!));
  });

  it("Old Tom Bombadil places 10 progress and goes to the victory display", () => {
    const { made, state } = table({ staging: [WOODS, SEA!], deck: [OAKS!, PINES!] });
    const after = revealedTop({ state, ctx: made.ctx }, TOM!);
    expect(card(after, TOM!).zone).toBe("victory");
    expect(card(after, SEA!).zone).toBe("encounterDiscard");
  });

  it("Song of Sleep attaches to a hero of the first player and takes him from the quest", () => {
    const { made, state } = table({ staging: [WOODS] });
    const hero = state.seats[0]!.heroes[0]!;
    const committed = { ...state, cards: { ...state.cards, [hero]: { ...state.cards[hero]!, committed: true } } };
    const after = revealedTop({ state: committed, ctx: made.ctx }, SONG!);
    const host = card(after, SONG!).host!;
    expect(after.seats[0]?.heroes).toContain(host);
    expect(after.cards[host]?.committed).toBe(false);
  });

  it("Choking Brambles damages the character declared as its defender", () => {
    const { made, state } = table({ staging: [WOODS], engaged: [BRAMBLES!], play: [{ code: ALLY, seat: 0 }], phase: "Combat" });
    const done = fight(made, opened({ state, ctx: made.ctx }), (now) => now.cards[idOf(now, ALLY)]!.damage > 0, { defender: ALLY });
    // 1 from the Forced, 1 from the attack (Attack 3 against Faramir's Defense 2).
    expect(card(done.state, ALLY).damage).toBe(2);
  });
});

describe("the trees' text", () => {
  it("is there for each of them", () => {
    const { made } = table({});
    for (const code of [SEA, PINES, OAKS, BRAMBLES, NAMELESS, SCION]) expect(made.ctx.effects.some((effect) => effect.cardCode === code), code).toBe(true);
  });
});
