// Rules: rr.cannot, rr.in-play-and-out-of-play, rr.when, rr.shadow-effects, dwd.regenerate, mec109.archery (data/rules/entries.json); ledger lines 906501:A:2, 906501:A:3, 906506:A:1, 906507:A:1.
// What a spec row cannot express on the Journey in the Dark Nightmare deck: a negative, a lock on every way out of a pile, a game over several steps. Each test starts its title with the line id it covers.
import { beforeAll, describe, expect, it } from "vitest";

import type { EngineStep } from "../../../rules/core/intents.ts";
import { regenerateEnemies } from "../../../rules/families/encounter/regenerate.ts";
import { modifiedStat } from "../../../rules/core/modified-stat.ts";
import { archeryTotal } from "../../../rules/combat/archery.ts";
import { pickCandidates } from "../../../rules/interpret/pick.ts";
import { expireModifiers, flagged, updateCard } from "../../../rules/core/state.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { first } from "../../../../test/harness/scene-kit.ts";
import { BALROG, fire as fireMoria, loadMoriaWorld, makeTable, runOne, type MoriaWorld } from "../../../../test/scenarios/journey-in-the-dark/scene.ts";

const JOURNEY = ["906501", "906502", "906503", "906504", "906505", "906506", "906507", "906508", "906509"];
let moria: MoriaWorld;

beforeAll(async () => {
  moria = await loadMoriaWorld();
  for (const [code, card] of await loadPrinted(JOURNEY)) moria.cards.set(code, card);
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


describe("Journey in the Dark Nightmare: what a spec row cannot show", () => {
  const withSetup = (table: ReturnType<typeof makeTable>, state = table.state) => syncConstants(spawn(state, "906501", { zone: "nightmare" }).state, table.ctx);

  it("906501:A:2 keeps a hero in the discard pile when a discard pile is shuffled into the deck, and shuffles the other cards", () => {
    const table = makeTable(moria, {});
    const withHero = spawn(table.state, "141001", { zone: "discard", seat: 0 });
    const withBoth = spawn(withHero.state, "f0", { zone: "discard", seat: 0 });
    const hero = withHero.id;
    const other = withBoth.id;
    const done = runOne(table, withSetup(table, withBoth.state), { verb: "ShuffleDiscardIntoDeck" }, table.frodo);
    expect(done.cards[hero]?.zone).toBe("discard");
    expect(done.cards[other]?.zone).toBe("deck");
    const free = runOne(table, syncConstants(withBoth.state, table.ctx), { verb: "ShuffleDiscardIntoDeck" }, table.frodo);
    expect(free.cards[hero]?.zone).toBe("deck");
  });

  it("906501:A:2 bars an encounter card's pick as well as a player card's, so the lock is the table's and not a card's", () => {
    const table = makeTable(moria, {});
    const piled = spawn(spawn(table.state, "141001", { zone: "discard", seat: 0 }).state, "f0", { zone: "discard", seat: 1 }).state;
    const locked = withSetup(table, piled);
    const any = pickCandidates(locked, { type: "card", control: "any", from: "discard" }, 0, [], null, table.ctx).map((id) => locked.cards[id]?.code);
    expect(any).not.toContain("141001");
  });

  it("906502:A:2 adds nothing with an empty encounter deck, and discards a card that is not an enemy", () => {
    const empty = makeTable(moria, { staging: ["906502"], deck: [] });
    const nothing = fireMoria(empty, empty.state, first(empty.state, "906502"), "906502:forced:1", [], "forced");
    expect(nothing.staging).toHaveLength(empty.state.staging.length);
    const table = makeTable(moria, { staging: ["906502"], deck: ["f0", "906508"] });
    const done = fireMoria(table, table.state, first(table.state, "906502"), "906502:forced:1", [], "forced");
    expect(done.cards[first(done, "f0")]?.zone).toBe("staging");
    expect(done.cards[first(done, "906508")]?.zone).toBe("encounterDeck");
  });

  it("906503:A:2 assigns no damage with an empty hand", () => {
    const table = makeTable(moria, { hand: [] });
    const done = fireMoria(table, table.state, first(spawn(table.state, "906503", { zone: "staging" }).state, "906503"), "906503:whenRevealed:1");
    expect(done.seats[0]?.heroes.every((id) => (done.cards[id]?.damage ?? 0) === 0)).toBe(true);
  });

  it("906509:A:2 takes the progress bar when the revealing player controls no character", () => {
    const table = makeTable(moria, {});
    const [one, two] = table.state.seats;
    const bare = { ...table.state, seats: [{ ...one, heroes: [] as string[] }, { ...two, heroes: [] as string[] }] as typeof table.state.seats };
    const done = fireMoria(table, spawn(bare, "906509", { zone: "staging" }).state, first(spawn(bare, "906509", { zone: "staging" }).state, "906509"), "906509:whenRevealed:1");
    expect(flagged(done, "table", "noQuestProgress")).toBe(true);
  });
});

describe("Journey in the Dark Nightmare: Very Weary", () => {
  it("906508:A:1 gives the damaged character -2 Willpower until the end of the phase, and the end of the phase takes it off again", () => {
    const table = makeTable(moria, { phase: "Quest", deck: ["f0"] });
    const committed = updateCard(table.state, table.frodo, { committed: true });
    const card = spawn(committed, "906508", { zone: "staging" });
    const done = fireMoria(table, card.state, card.id, "906508:whenRevealed:1");
    const frodo = (state: typeof done) => state.cards[table.frodo]!;
    const base = modifiedStat(committed, committed.cards[table.frodo]!, "willpower", table.ctx.cards);
    expect(frodo(done).damage).toBe(1);
    expect(modifiedStat(done, frodo(done), "willpower", table.ctx.cards)).toBe(Math.max(0, base - 2));
    const over = expireModifiers(done, ["endOfPhase"]);
    expect(modifiedStat(over, frodo(over), "willpower", table.ctx.cards)).toBe(base);
  });
});
