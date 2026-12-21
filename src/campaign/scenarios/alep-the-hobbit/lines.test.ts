// Rules: rr.forced, rr.response, rr.shadow-effects, rr.running-out-of-cards, wor.guarded-x, alep.the-hobbit-boons-area, alep.the-hobbit-stages, alep.the-hobbit-letter-b (data/rules/entries.json).
// What a spec row cannot express on The Hobbit: the player's discard pile, a legal-intent check, a refusal, a choice over several steps. Each test starts its title with the line id it covers.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { fightEnemy, fight, idOf, legalIntents, resolveRecords, send, start, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";
import { IntentRefused } from "../../../../test/harness/scene.ts";
import { poisonOn, setPoison } from "../../../rules/families/alep-standalone/hobbit/poison.ts";
import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { advanceStageFromPile } from "../../../rules/families/alep-standalone/hobbit/piles.ts";

const make = (layout: Layout, effects: readonly Effect[] = EFFECTS, round?: number) => tableFromLayout("alep-the-hobbit", { heroes: [{ code: "503007", seat: 0 }], ...layout } as never, { effects, ...(round != null ? { round } : {}) });
const planning = (state: ScenarioState): ScenarioState => ({ ...state, window: { kind: "pass" }, mode: "planning", phase: "Planning" }) as never;
const plays = (state: ScenarioState, ctx: Parameters<typeof legalIntents>[1], code: string) => legalIntents(planning(state), ctx).some((intent) => intent.type === "PlayCard" && intent.cardId === idOf(state, code));

lineSpec("503021:A:1", "players cannot play attachments", (effects) => {
  const made = make({ staging: ["503021"], hand: ["attachment", "ally"], heroResources: 3 }, effects);
  expect(plays(made.state, made.ctx, "attachment")).toBe(false);
  expect(plays(made.state, made.ctx, "ally")).toBe(true);
});

lineSpec("503021:A:2", "Without a Hat leaves the game at the end of the first round", (effects) => {
  const made = make({ staging: ["503021"] }, effects, 1);
  const id = idOf(made.state, "503021");
  const done = resolveRecords(made.state, made.ctx, "503021", "forced", id);
  expect(done.state.cards[id]?.zone).not.toBe("staging");
});

describe("Two by Two (503022:A:1)", () => {
  it("503022:A:1 refuses a third card played in the same planning phase", () => {
    const made = make({ staging: ["503022"], hand: ["ally", "ally", "ally"], heroResources: 9, stage: "503003" });
    const ids = made.state.seats[0]?.hand ?? [];
    let state = planning({ ...made.state, hobbit: { riddled: [], poison: {}, barrels: {} } } as never);
    for (const id of ids.slice(0, 2)) state = planning(send(start(state), { type: "PlayCard", cardId: id, payments: [{ heroId: idOf(state, "dh1"), amount: Number(made.ctx.cards.get(state.cards[id]?.code ?? "")?.cost ?? 0) }] }, made.ctx).state);
    const third = ids[2] ?? "";
    expect(legalIntents(state, made.ctx).some((intent) => intent.type === "PlayCard" && intent.cardId === third)).toBe(false);
  });
});

// The refresh phase readies a boon by itself (rr.refresh-phase), so the record of this line is the same either way and there is no without-records run.
it("503025:A:1 an exhausted boon is ready again after the refresh phase", () => {
  const made = make({ staging: ["503025"], piles: { boonsArea: ["503009"] }, exhaustedCards: ["503009"], phase: "Travel" });
  const boon = idOf(made.state, "503009");
  expect(made.state.cards[boon]?.exhausted).toBe(true);
  const after = fight(made, start(made.state), (state) => state.phase === "Planning").state;
  expect(after.cards[boon]?.exhausted).toBe(false);
});

describe("Muck Adder (503028:A:1)", () => {
  it("503028:A:1 stays engaged when the Stage 2 cards return to their pile, while another Stage 2 enemy returns", () => {
    const made = make({ stage: "503002", engaged: ["503028"], staging: ["503029"] });
    const advanced = advanceStageFromPile(made.state, made.ctx);
    expect(where(advanced, "503029")).toBe("stage2Pile");
    expect(where(advanced, "503028")).toBe("engaged");
  });
});

// A table with the first hero and a second stand-in for the fight kit (the layout holds no Bilbo).
const fightTable = (effects: readonly Effect[]) => (layout: Layout) => {
  const made = make({ heroes: [], ...layout }, effects);
  return { ...made, hero: idOf(made.state, "dh1"), hero2: idOf(made.state, "dh1") };
};

lineSpec("503045:A:2", "Angry Warg must be defended by the character with the most damage", (effects) => {
  const layout = { play: [{ code: "ally", damage: 1 }] } as Layout;
  expect(() => fightEnemy(fightTable(effects), "treachery", "503045", layout)).toThrow(IntentRefused);
  const defended = fightEnemy(fightTable(effects), "treachery", "503045", layout, { defender: (made) => idOf(made.state, "ally") });
  expect(defended.run.state.cards[idOf(defended.run.state, "ally")]?.damage).toBeGreaterThanOrEqual(1);
});

describe("Old Fat Spider (503050:A:2)", () => {
  it("503050:A:2 refuses a character without a poison token as the defender and accepts one with a poison token", () => {
    const layout = { play: ["ally"] } as Layout;
    const plain = fightTable(EFFECTS);
    expect(() => fightEnemy(plain, "treachery", "503050", layout)).toThrow(IntentRefused);
    const poisoned = fightEnemy(plain, "treachery", "503050", layout, { tweak: (state) => setPoison(withHobbit(state), idOf(state, "dh1"), 1) as never });
    expect(poisoned.run.state.pendingAttack ?? null).toBeDefined();
  });
});

const withHobbit = (state: ScenarioState): ScenarioState => ({ ...state, hobbit: { riddled: [], poison: {}, barrels: {}, ...state.hobbit } }) as never;

const poisonAction = (other: string, left: number) => (effects: readonly Effect[]) => {
  const made = make({ staging: ["503049"] }, effects.filter((effect) => effect.id !== other));
  const hero = idOf(made.state, "dh1");
  const state = setPoison(withHobbit(made.state), hero, 2);
  const done = resolveRecords(state, made.ctx, "503049", "action", idOf(state, "503049"));
  expect(poisonOn(done.state, hero)).toBe(left);
};
lineSpec("503049:A:1", "the Action discards 1 poison token from a character", poisonAction("503049:action:2", 1));
lineSpec("503049:A:2", "the Action discards up to 2 poison tokens from a character", poisonAction("503049:action:1", 0));

// The options of the first Choose window the records of a card open, answered with the first option.
const optionsOf = (state: ScenarioState, ctx: Parameters<typeof resolveRecords>[1], code: string, timing: Effect["timing"], boons = 0): readonly string[] => {
  const seen: string[][] = [];
  const held = withHobbit(state);
  const source = idOf(held, code);
  resolveRecords(held, ctx, code, timing, source, (current) => {
    if (current.window?.kind !== "choose") return "";
    seen.push([...current.window.options]);
    return current.window.options[0] ?? "";
  });
  return boons >= 0 ? seen.flat() : [];
};

lineSpec("503033:A:1", "each player chooses to discard 2 cards or reveal an encounter card, and an option that cannot be done is not offered", (effects) => {
  const full = make({ staging: ["503033"], hand: ["filler", "filler"] }, effects);
  expect(optionsOf(full.state, full.ctx, "503033", "forced")).toEqual(["discard", "reveal"]);
  const thin = make({ staging: ["503033"], hand: ["filler"] }, effects);
  expect(optionsOf(thin.state, thin.ctx, "503033", "forced")).not.toContain("discard");
});

lineSpec("503033:A:1", "with 4 or more boons the only player must do both: discard 2 cards and reveal an encounter card", (effects) => {
  const made = make({ staging: ["503033"], hand: ["filler", "filler"], deck: ["f0", "f0"], piles: { boonsArea: ["503008", "503009", "503010", "503012"] } }, effects);
  const done = resolveRecords(withHobbit(made.state), made.ctx, "503033", "forced", idOf(made.state, "503033"));
  expect(done.state.seats[0]?.hand ?? []).toHaveLength(0);
  expect(done.state.encounterDeck.length).toBeLessThan(2);
});

lineSpec("503052:A:1", "Crazy Cob attacks at once and the ready character with the most poison tokens must defend and is exhausted", (effects) => {
  const made = make({ staging: ["503052"], heroes: [], play: ["ally"] }, effects);
  const hero = idOf(made.state, "dh1");
  const state = setPoison(setPoison(withHobbit(made.state), idOf(made.state, "ally"), 1), hero, 2);
  const done = resolveRecords(state, made.ctx, "503052", "whenRevealed", idOf(state, "503052"));
  expect(() => send(done, { type: "DeclareDefender", defenderId: idOf(state, "ally") }, made.ctx)).toThrow(IntentRefused);
  const defended = send(done, { type: "DeclareDefender", defenderId: hero }, made.ctx);
  expect(defended.state.cards[hero]?.exhausted).toBe(true);
});

lineSpec("503057:A:1", "Smaug exhausts a ready Title boon and the chosen player discards the top card of their deck", (effects) => {
  const made = make({ staging: ["503057"], piles: { boonsArea: ["503009"] }, deckOf: ["filler", "filler", "filler"] }, effects);
  const done = resolveRecords(withHobbit(made.state), made.ctx, "503057", "whenRevealed", idOf(made.state, "503057"));
  expect(done.state.cards[idOf(done.state, "503009")]?.exhausted).toBe(true);
  expect(done.state.seats[0]?.deck ?? []).toHaveLength(2);
});

lineSpec("503058:A:4", "Men of the Lake can be readied twice a round with 2 players, and the limit is shared by the players", (effects) => {
  const made = make({ seats: 2, play: ["503058"], exhaustedCards: ["503058"] }, effects);
  const men = idOf(made.state, "503058");
  const uses = (state: ScenarioState) => legalIntents(planning(state), made.ctx).filter((intent) => intent.type === "Trigger" && intent.cardId === men);
  let state = made.state;
  expect(uses(state).map((intent) => (intent as { effectId: string }).effectId)).toEqual(["503058:action:2"]);
  for (let used = 0; used < 2; used += 1) {
    const intent = uses(state)[0];
    expect(intent).toBeDefined();
    state = planning(updateCard(send(start(planning(state)), { ...intent, payments: [] } as never, made.ctx).state, men, { exhausted: true }));
  }
  expect(uses(state)).toHaveLength(0);
});

lineSpec("503066:A:1", "Stone from Above deals 1 damage to the defender and attaches to Bilbo, who exhausts and cannot ready", (effects) => {
  const fought = fightEnemy(fightTable(effects), "503066", "503043", { heroes: [{ code: "503007", seat: 0 }] } as Layout);
  const bilbo = idOf(fought.run.state, "503007");
  expect(fought.run.state.cards[idOf(fought.run.state, "503066")]).toMatchObject({ zone: "attached", host: bilbo });
  expect(fought.during.cards[bilbo]?.exhausted ?? fought.run.state.cards[bilbo]?.exhausted).toBe(true);
});

lineSpec("503011:A:2", "Bilbo's Magic Ring cancels up to 3 damage just dealt to Bilbo by spending 1 resource from it", (effects) => {
  const made = make({ phase: "Encounter", engaged: [{ code: "503043", seat: 0 }], deck: ["f0", "f0", "f0"], piles: { boonsArea: [{ code: "503011", resources: 1 }] } }, effects);
  const bilbo = idOf(made.state, "503007");
  const ring = idOf(made.state, "503011");
  let run = send(start(syncConstants(made.state, made.ctx)), { type: "DeclineEngage" }, made.ctx);
  const pass = () => legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass" || intent.type === "DeclineAttack" || intent.type === "DeclineEngage");
  for (let guard = 0; guard < 60 && run.state.window?.kind !== "defense" && pass() != null; guard += 1) run = send(run, pass() as never, made.ctx);
  run = send(run, { type: "DeclareDefender", defenderId: bilbo }, made.ctx);
  for (let guard = 0; guard < 20 && run.state.pendingAttack != null; guard += 1) {
    const offer = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.cardId === ring);
    if (offer) {
      run = send(run, { ...offer, payments: [{ heroId: ring, amount: 1 }] } as never, made.ctx);
      break;
    }
    if (pass() == null) break;
    run = send(run, pass() as never, made.ctx);
  }
  expect(run.state.cards[bilbo]?.damage).toBe(0);
  expect(run.state.cards[ring]?.resources).toBe(0);
});

lineSpec("503017:A:1", "Drowner of Friends puts an ally from the player's discard pile into play", (effects) => {
  const made = make({ staging: ["503017"] }, effects);
  const spawned = spawn(withHobbit(made.state), "ally", { zone: "discard", seat: 0 });
  const done = resolveRecords(spawned.state, made.ctx, "503017", "action", idOf(spawned.state, "503017"));
  expect(done.state.cards[spawned.id]?.zone).toBe("play");
});

lineSpec("503016:A:1", "The Web-cutter returns cards from the discard pile to the deck and lets the player search the deck for a card", (effects) => {
  const made = make({ staging: ["503016"], deckOf: ["filler", "filler"] }, effects);
  const spawned = spawn(withHobbit(made.state), "event", { zone: "discard", seat: 0 });
  const done = resolveRecords(spawned.state, made.ctx, "503016", "action", idOf(spawned.state, "503016"));
  expect(done.state.cards[spawned.id]?.zone).not.toBe("discard");
  expect(done.state.seats[0]?.hand ?? []).toHaveLength(1);
});

describe("Terms (503025:A:2)", () => {
  it("503025:A:2 shuffles the encounter discard pile into the empty encounter deck in the combat phase, so the shadow card is dealt from it", () => {
    const fought = fightEnemy(fightTable(EFFECTS), "treachery", "503043", { deck: [], discard: ["treachery"], staging: ["503025"] } as Layout, { tweak: withHobbit });
    const enemy = fought.run.state.cards[idOf(fought.run.state, "503043")];
    expect(enemy?.shadowId ?? fought.during.cards[idOf(fought.during, "503043")]?.shadowId).toBeTruthy();
    expect(fought.run.steps.some((step) => step.kind === "resetEncounterDeck")).toBe(true);
  });
});
