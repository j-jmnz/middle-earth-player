// Rules: rr.cannot, rr.in-play-and-out-of-play, mec109.multiple-staging-areas, mec109.archery, mec109.toughness, dwd.regenerate, rr.travel, rr.explored (data/rules/entries.json); ledger lines 906501:A:2, 906501:A:3, 906506:A:1, 906507:A:1, 906604:A:1, 906604:A:2, 906605:A:1,
// 906605:A:2, 906602:A:2, 906606:A:2, 906607:A:2. The engine pieces the Journey in the Dark and Breaking of the Fellowship Nightmare decks added: the hero lock on discard piles, a gained Archery and Regenerate on the Balrog, the stage of a staging area, the players at a stage, the area to
// the left and the highest-toughness pick.
import { beforeAll, describe, expect, it } from "vitest";

import type { EngineStep } from "../../core/intents.ts";
import { printedOf } from "../../core/printed.ts";
import { regenerateEnemies } from "../encounter/regenerate.ts";
import { archeryTotal } from "../../combat/combat.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { stageCapOf } from "../mordor/stage-cap.ts";
import { areaOf } from "../breaking/areas.ts";
import { toughnessOf } from "../../core/keywords.ts";
import { updateCard } from "../../core/state.ts";
import { moveCard, spawn } from "../../core/zones.ts";
import { fireForced } from "../../windows/triggers.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { first } from "../../../../test/harness/scene-kit.ts";
import { BALROG, fire as fireMoria, loadMoriaWorld, makeTable, runOne, type MoriaWorld } from "../../../../test/scenarios/journey-in-the-dark/scene.ts";
import { expectOk } from "../../core/test-fixture.ts";
import { reduce } from "../../engine/reduce.ts";
import { pushCardEffects } from "../../interpret/effect-frames.ts";
import { recordOf, fire as fireBreaking, loadBreakingWorld, makeBreaking, settled, type BreakingWorld } from "../../../../test/scenarios/breaking-of-the-fellowship/scene.ts";

const JOURNEY = ["906501", "906502", "906503", "906504", "906505", "906506", "906507", "906508", "906509"];
const BREAKING = ["906602", "906603", "906604", "906605", "906606", "906607", "906608"];
let moria: MoriaWorld;
let breaking: BreakingWorld;

beforeAll(async () => {
  moria = await loadMoriaWorld();
  for (const [code, card] of await loadPrinted(JOURNEY)) moria.cards.set(code, card);
  breaking = await loadBreakingWorld();
  for (const [code, card] of await loadPrinted(BREAKING)) breaking.cards.set(code, card);
}, 60_000);

describe("Journey in the Dark Nightmare: the setup card's constants", () => {
  it("906501:A:2 keeps a hero in a discard pile there, and lets the other cards go", () => {
    const table = makeTable(moria, {});
    const withHero = spawn(spawn(table.state, "141001", { zone: "discard", seat: 0 }).state, "f0", { zone: "discard", seat: 0 }).state;
    const open = syncConstants(withHero, table.ctx);
    const pick = { type: "card", control: "you", from: "discard" } as const;
    const before = pickCandidates(open, pick, 0, [], null, table.ctx).map((id) => open.cards[id]?.code);
    expect(before).toContain("141001");
    const locked = syncConstants(spawn(withHero, "906501", { zone: "nightmare" }).state, table.ctx);
    const after = pickCandidates(locked, pick, 0, [], null, table.ctx).map((id) => locked.cards[id]?.code);
    expect(after).not.toContain("141001");
    expect(after).toContain("f0");
  });

  it("906501:A:3 holds stage 3B until The Balrog lies in the victory display", () => {
    const base = makeTable(moria, { stage: "142042", progress: 14 });
    const withSetup = (state: typeof base.state) => syncConstants(spawn(state, "906501", { zone: "nightmare" }).state, base.ctx);
    const held = runOne(base, withSetup(base.state), { verb: "ProgressQuest", amount: 1 }, base.frodo);
    expect(held.stageCleared).toBe(false);
    const free = makeTable(moria, { stage: "142042", progress: 14, victory: [BALROG] });
    const won = runOne(free, withSetup(free.state), { verb: "ProgressQuest", amount: 1 }, free.frodo);
    expect(won.stageCleared).toBe(true);
  });
});

describe("Journey in the Dark Nightmare: Fiery Whip and Flaming Sword", () => {
  it("906506:A:1 attaches to The Balrog while it is set aside, and gives it Archery 4 and +1 Defense once it is in play", () => {
    const table = makeTable(moria, { setAside: [BALROG], staging: ["906506"] });
    const whip = first(table.state, "906506");
    const attached = fireMoria(table, table.state, whip, "906506:whenRevealed:1");
    const balrog = first(attached, BALROG);
    expect(attached.cards[whip]?.host).toBe(balrog);
    expect(attached.cards[whip]?.zone).toBe("attached");
    const inPlay = syncConstants(spawn(updateCard(attached, balrog, { zone: "staging" }), "f0", { zone: "deck", seat: 0 }).state, table.ctx);
    expect(archeryTotal(inPlay, table.ctx.cards)).toBe(4);
    expect(inPlay.modifiers.some((modifier) => modifier.stat === "defense" && modifier.instanceId === balrog && modifier.amount === 1)).toBe(true);
  });

  it("906506:A:1 is discarded with The Balrog in the victory display, and the Balrog that loses its keywords loses the Archery", () => {
    const table = makeTable(moria, { victory: [BALROG], staging: ["906506"] });
    const whip = first(table.state, "906506");
    const done = fireMoria(table, table.state, whip, "906506:whenRevealed:1");
    expect(done.cards[whip]?.host).toBeNull();
    const play = makeTable(moria, { staging: [BALROG, "906506"] });
    const attached = fireMoria(play, play.state, first(play.state, "906506"), "906506:whenRevealed:1");
    const balrog = first(attached, BALROG);
    expect(archeryTotal(attached, play.ctx.cards)).toBe(4);
    const blank = { ...attached, modifiers: [...attached.modifiers, { instanceId: balrog, sourceId: balrog, stat: "losesKeywords" as const, amount: 1, until: "whileSourceInPlay" as const }] };
    expect(archeryTotal(blank, play.ctx.cards)).toBe(0);
  });

  it("906507:A:1 gives The Balrog Regenerate 4: it heals 4 damage in the refresh phase, and none once it loses its keywords", () => {
    const table = makeTable(moria, { staging: [BALROG, "906507"] });
    const attached = fireMoria(table, table.state, first(table.state, "906507"), "906507:whenRevealed:1");
    const balrog = first(attached, BALROG);
    const hurt = updateCard(attached, balrog, { damage: 6 });
    const steps: EngineStep[] = [];
    expect(regenerateEnemies(hurt, table.ctx, steps).cards[balrog]?.damage).toBe(2);
    const blank = { ...hurt, modifiers: [...hurt.modifiers, { instanceId: balrog, sourceId: balrog, stat: "losesKeywords" as const, amount: 1, until: "whileSourceInPlay" as const }] };
    expect(regenerateEnemies(blank, table.ctx, steps).cards[balrog]?.damage).toBe(6);
  });
});

describe("Breaking of the Fellowship Nightmare: stages and areas", () => {
  const separate = (layout: Parameters<typeof makeBreaking>[1] = {}) => makeBreaking(breaking, { seats: 2, stage: "separate", phase: "Quest", ...layout });

  it("906604:A:1 caps the stage of the area that holds Langflood River, and no other", () => {
    const table = separate({ areas: [["906604"], []] });
    const stages = table.state.seats.map((seat) => seat.stage ?? "");
    expect(stageCapOf(table.state, stages[0] ?? "")?.cap).toBe(4);
    expect(stageCapOf(table.state, stages[1] ?? "")).toBeNull();
  });

  it("906604:A:2 adds an explored Langflood River to the staging area to the left of the area it was the active location of", () => {
    const table = separate({ active: [null, "906604"] });
    const river = first(table.state, "906604");
    const gone = settled(table, moveCard(table.state, river, { zone: "encounterDiscard" }));
    expect(gone.cards[river]?.leftArea).toBe(1);
    const moved = settled(table, fireForced({ ...gone, window: null }, { trigger: "leftPlay", seat: null, cardId: river, explored: true }, table.ctx, []));
    expect(areaOf(moved, river)).toBe(0);
    expect(moved.cards[river]?.zone).toBe("staging");
  });

  it("906605:A:1 gives the Uruk-hai at the stage of Western Emyn Muil Toughness 1, and only those", () => {
    const table = separate({ areas: [["906605", "906603"], ["906603"]] });
    const [near, far] = table.state.seats.map((seat) => seat.staging.find((id) => table.state.cards[id]?.code === "906603") ?? "");
    const read = (id: string) => toughnessOf(table.state, id, printedOf(table.ctx.cards, "906603"));
    expect(read(near ?? "")).toBe(3);
    expect(read(far ?? "")).toBe(2);
  });

  it("906605:A:2 picks the enemy with the highest Toughness in the staging area, and none with no enemy there", () => {
    const table = separate({ areas: [["906605", "906603", "906602"], []] });
    const pick = { type: "enemy", control: "any", stagingOnly: true, highestToughness: true } as const;
    const found = pickCandidates(table.state, pick, 0, [], first(table.state, "906605"), table.ctx).map((id) => table.state.cards[id]?.code);
    expect(found).toEqual(["906603"]);
    expect(pickCandidates(table.state, pick, 1, [], first(table.state, "906605"), table.ctx)).toEqual([]);
  });

  it("906602:A:2 deals 2 damage to a character of each player at its stage only", () => {
    const table = separate({ areas: [["906602"], []] });
    const archer = first(table.state, "906602");
    const done = fireBreaking(table, table.state, archer, "906602:forced:1", [], "forced");
    const damage = (seat: number) => (seat === 0 ? [...(table.heroes[0] ?? []), table.frodo] : (table.heroes[1] ?? [])).reduce((sum, id) => sum + (done.cards[id]?.damage ?? 0), 0);
    expect(damage(0)).toBe(2);
    expect(damage(1)).toBe(0);
    const shared = makeBreaking(breaking, { seats: 2, staging: ["906602"], phase: "Quest", frodo: false });
    const both = fireBreaking(shared, shared.state, first(shared.state, "906602"), "906602:forced:1", [], "forced");
    const total = [...shared.heroes[0] ?? [], ...shared.heroes[1] ?? []].reduce((sum, id) => sum + (both.cards[id]?.damage ?? 0), 0);
    expect(total).toBe(4);
  });

  it("906606:A:2 adds 6 to the archery total of the revealing player's stage, and X discarded cards take X off", () => {
    const table = separate({ areas: [[], []] });
    const card = spawn(table.state, "906606", { zone: "staging" }).state;
    const id = first(card, "906606");
    const raised = fireBreaking(table, card, id, "906606:whenRevealed:1", []);
    expect(archeryTotal(raised, table.ctx.cards, 0)).toBe(6);
    expect(archeryTotal(raised, table.ctx.cards, 1)).toBe(0);
    expect(raised.modifiers.some((modifier) => modifier.stat === "archeryBonus" && modifier.amount === 6)).toBe(true);
  });

  it("906606:A:2 lets each player at the stage discard X cards from his hand to take X off", () => {
    const table = separate({ areas: [[], []] });
    let state = spawn(spawn(spawn(table.state, "906606", { zone: "staging" }).state, "filler", { zone: "hand", seat: 0 }).state, "filler", { zone: "hand", seat: 0 }).state;
    const id = first(state, "906606");
    state = settled(table, pushCardEffects({ ...state, window: null }, "whenRevealed", id, 0, false, [recordOf("906606:whenRevealed:1")], table.ctx, []));
    state = settled(table, expectOk(reduce(state, { type: "Choose", optionId: "x2" }, table.ctx)).state);
    expect(state.seats[0]?.hand).toHaveLength(0);
    expect(archeryTotal(state, table.ctx.cards, 0)).toBe(4);
  });

  it("906607:A:2 raises the threat of each player at its stage and moves the enemies of that area to the first player's", () => {
    const table = separate({ areas: [[], ["906602", "906603"]] });
    const stage = table.state.seats[1]?.stage ?? "";
    const withCard = spawn(table.state, "906607", { zone: "attached" }).state;
    const hunting = first(withCard, "906607");
    const attached = settled(table, { ...withCard, cards: { ...withCard.cards, [hunting]: { ...withCard.cards[hunting]!, host: stage } } });
    const done = fireBreaking(table, attached, hunting, "906607:forced:1", [], "forced");
    expect(done.seats[1]?.threat).toBe((table.state.seats[1]?.threat ?? 0) + 2);
    expect(done.seats[0]?.threat).toBe(table.state.seats[0]?.threat);
    expect(done.seats[0]?.staging.map((id) => done.cards[id]?.code).sort()).toEqual(["906602", "906603"]);
    expect(done.cards[hunting]?.zone).not.toBe("attached");
  });
});
