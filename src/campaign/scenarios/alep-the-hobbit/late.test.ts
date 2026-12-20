// Rules: alep.the-hobbit-stages, alep.the-hobbit-boons-area (data/rules/entries.json) . The tokens of the late stages: poison, barrels, Longing for Home and Bolg.
import { describe, expect, it } from "vitest";

import { moveCard } from "../../../rules/core/zones.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { idOf, opened, send, start, statOf, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { bolgEngages, noteBolgSeats } from "../../../rules/families/alep-standalone/hobbit/hooks.ts";
import { barrelHolders, barrelsOn, clearBarrels, needsBarrels } from "../../../rules/families/alep-standalone/hobbit/barrels.ts";
import { poisonOn, replacePoisonWithDamage, setPoison } from "../../../rules/families/alep-standalone/hobbit/poison.ts";

const table = (layout: Record<string, unknown> = {}) => tableFromLayout("alep-the-hobbit", { stage: "503004", heroes: [{ code: "503007", seat: 0 }, { code: "dh1", seat: 0 }], ...layout } as never);

describe("poison tokens (503004:A:1, 503004:B:3)", () => {
  it("503004:A:1 each poison token takes 1 hit point from its character, and the tokens leave when they are replaced", () => {
    const made = table();
    const hero = idOf(made.state, "dh1");
    const hitPoints = (state: typeof made.state) => statOf(state, made.ctx.cards, "dh1", "hitPoints");
    const before = hitPoints(made.state);
    const poisoned = opened(made, setPoison(made.state, hero, 2)).state;
    expect(poisonOn(poisoned, hero)).toBe(2);
    expect(hitPoints(poisoned)).toBe(before - 2);
    const replaced = opened(made, replacePoisonWithDamage(poisoned)).state;
    expect(poisonOn(replaced, hero)).toBe(0);
    expect(replaced.cards[hero]?.damage).toBe(2);
    expect(hitPoints(replaced)).toBe(before);
  });
});

describe("tokens leave with their card (503004:A:1, 503005:A:1)", () => {
  it("503004:A:1 a character that leaves play and returns (same id) holds no poison or barrel token", () => {
    const made = table({ stage: "503005" });
    const hero = idOf(made.state, "dh1");
    const marked = opened(made, setPoison(made.state, hero, 2)).state;
    const withBarrel = { ...marked, hobbit: { ...marked.hobbit!, barrels: { [hero]: 1 } } };
    const left = settle(opened(made, moveCard(withBarrel, hero, { zone: "hand", seat: 0 })).state, made.ctx, []);
    expect(left.hobbit?.poison[hero]).toBeUndefined();
    expect(left.hobbit?.barrels[hero]).toBeUndefined();
    const back = settle(opened(made, moveCard(left, hero, { zone: "heroes", seat: 0 })).state, made.ctx, []);
    expect(poisonOn(back, hero)).toBe(0);
    expect(barrelsOn(back, hero)).toBe(0);
  });
});

describe("the poisoned stage (503004:B:1)", () => {
  it("503004:B:1 takes 1 hit point from a character for each poison token on it", () => {
    const made = table();
    const hero = idOf(made.state, "dh1");
    const before = statOf(made.state, made.ctx.cards, "dh1", "hitPoints");
    const poisoned = opened(made, setPoison(made.state, hero, 3)).state;
    expect(statOf(poisoned, made.ctx.cards, "dh1", "hitPoints")).toBe(before - 3);
  });
});

describe("barrel tokens (503005:A:1, 503005:B:1)", () => {
  it("503005:A:1 a hero that is not a Baggins hero needs 2 tokens, and a Baggins hero none", () => {
    const made = table({ stage: "503005" });
    const hero = idOf(made.state, "dh1");
    const bilbo = idOf(made.state, "503007");
    expect(barrelHolders(made.state, 0, made.ctx)).toContain(hero);
    expect(needsBarrels(made.state, hero, made.ctx)).toBe(true);
    expect(needsBarrels(made.state, bilbo, made.ctx)).toBe(false);
    const held = { ...made.state, hobbit: { riddled: [], poison: {}, barrels: { [hero]: 1 } } };
    expect(needsBarrels(held, hero, made.ctx)).toBe(true);
    const done = { ...made.state, hobbit: { riddled: [], poison: {}, barrels: { [hero]: 2 } } };
    expect(needsBarrels(done, hero, made.ctx)).toBe(false);
  });

  it("503005:B:1 every barrel token leaves the game", () => {
    const made = table({ stage: "503005" });
    const hero = idOf(made.state, "dh1");
    const held = { ...made.state, hobbit: { riddled: [], poison: {}, barrels: { [hero]: 2 } } };
    expect(barrelsOn(clearBarrels(held), hero)).toBe(0);
  });
});

describe("Longing for Home (503023:A:1, 503023:A:2)", () => {
  it("503023:A:1 it attaches to the hero with the highest Willpower (the owner chooses on a tie) and 503023:A:2 takes 2 Willpower from it", () => {
    const made = table({ hand: ["503023"] });
    const hero = idOf(made.state, "dh1");
    const withHobbit = { ...made.state, hobbit: { riddled: [], poison: {}, barrels: {} } };
    const before = statOf(withHobbit, made.ctx.cards, "dh1", "willpower");
    // Bilbo and the hero hold the same Willpower: the owner chooses (reading 12), so the settled table asks and attaches nothing yet.
    const asked = settle({ ...withHobbit, window: null, mode: "stopped" }, made.ctx, []);
    expect(asked.cards[idOf(asked, "503023")]?.zone).toBe("hand");
    expect(asked.window).toMatchObject({ kind: "choose", seat: 0, options: expect.arrayContaining([hero]) });
    const swept = send(start(asked), { type: "Choose", optionId: hero }, made.ctx).state;
    const longing = idOf(swept, "503023");
    expect(swept.cards[longing]?.zone).toBe("attached");
    expect(swept.cards[longing]?.host).toBe(hero);
    expect(statOf(swept, made.ctx.cards, "dh1", "willpower")).toBe(before - 2);
  });
});

describe("Longing for Home on a hero (503023:A:2)", () => {
  it("503023:A:2 takes 2 Willpower from the hero it is attached to", () => {
    const made = table({ attached: [{ code: "503023", to: "dh1", encounter: true }] });
    const bare = table();
    expect(statOf(made.state, made.ctx.cards, "dh1", "willpower")).toBe(statOf(bare.state, bare.ctx.cards, "dh1", "willpower") - 2);
  });
});

describe("Bolg (503068:A:3)", () => {
  it("503068:A:3 in the combat phase Bolg is considered engaged with a player who has no Army enemy engaged", () => {
    const made = table({ stage: "503006", staging: ["503068"] });
    const bolg = idOf(made.state, "503068");
    const flag = { instanceId: bolg, sourceId: bolg, stat: "engagedWithUnarmied" as const, amount: 1, until: "endOfPhase" as const };
    const combat = { ...made.state, phase: "Combat" as const, modifiers: [...made.state.modifiers, flag] };
    expect(bolgEngages(opened(made, combat).state, bolg, 0)).toBe(false);
    const noted = noteBolgSeats({ ...combat, hobbit: { riddled: [], poison: {}, barrels: {} } });
    expect(bolgEngages(opened(made, noted).state, bolg, 0)).toBe(true);
    expect(bolgEngages(opened(made, { ...noted, modifiers: [] }).state, bolg, 0)).toBe(false);
  });
});

describe("X hit points (503027:A:1, 503068:A:1)", () => {
  const settled = (made: ReturnType<typeof table>, code: string) => {
    const done = settle(opened(made, made.state).state, made.ctx, []);
    return done.cards[idOf(made.state, code)]?.zone;
  };

  it("503027:A:1 Tom, Bert, and William is destroyed at 9 damage alone, and leaves the staging area although it cannot leave it", () => {
    expect(settled(table({ staging: [{ code: "503027", damage: 8 }] }), "503027")).toBe("staging");
    expect(settled(table({ staging: [{ code: "503027", damage: 9 }] }), "503027")).toBe("victory");
  });

  it("503068:A:1 Bolg is destroyed at 6 damage alone, and leaves the staging area although it cannot leave it", () => {
    expect(settled(table({ stage: "503006", staging: [{ code: "503068", damage: 5 }] }), "503068")).toBe("staging");
    expect(settled(table({ stage: "503006", staging: [{ code: "503068", damage: 6 }] }), "503068")).toBe("encounterDiscard");
  });
});
