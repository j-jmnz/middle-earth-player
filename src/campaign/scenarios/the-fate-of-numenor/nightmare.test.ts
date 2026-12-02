// Rules: dcce.uncharted, dcce.ship-objectives, rr.travel, rr.active-location, rr.refresh-phase, rr.search, rr.explored, rr.forced, rr.the-letter-x, rr.first-player, rr.modifiers, rr.gains, rr.attachment-cards, faq.immune-expanded, faq.enemy-attacks-outside-combat (data/rules/entries.json).
import { beforeAll, describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { hasKeyword, modifiedStat } from "../../../rules/core/keywords.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { legalIntents, type PlayerIntent } from "../../../rules/engine/reduce.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { doRefresh } from "../../../rules/engine/refresh.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { attachBlocked } from "../../../rules/interpret/restrictions.ts";
import { stagingThreat } from "../../../rules/quest/quest.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { CODES, fateFight, fateTable, finish, idOf, loadFateWorld, send, start, type FateLayout, type FateWorld, type Run } from "../../../../test/scenarios/the-fate-of-numenor/scene.ts";

// The Fate of Númenor Nightmare deck (9047): a test for each record whose behaviour needs a game moment, each title starting with its line id. `lineSpec` runs the check on every record and again without the records of the line, which must fail it.
// The Lost Island side of each card prints the same three lines, so they run for each card from the list below (the line ids are written out, each stands for one record).
const SETUP = "904701";
const SHRINE = "904702";
const TEMPLE = "904703";
const GRAVES = "904704";
const RUINS = "904705";
const JUNGLE = "904706";
const DESECRATED = "904707";
const FORSAKEN = "904708";
const GUARDIAN = "904709";
const STEPS = "904710";
const FOLLY = "904712";
const NIGHTMARE_CODES = [SETUP, SHRINE, TEMPLE, GRAVES, RUINS, JUNGLE, DESECRATED, FORSAKEN, GUARDIAN, STEPS, "904711", FOLLY];
const ISLAND_BARS = ["904702:B:2", "904703:B:2", "904704:B:2", "904705:B:2", "904706:B:2", "904707:B:2", "904708:B:2"];
const ISLAND_FLIPS = ["904702:B:3", "904703:B:3", "904704:B:3", "904705:B:3", "904706:B:3", "904707:B:3", "904708:B:3"];
const ISLAND_LOOKS = ["904702:B:4", "904703:B:4", "904704:B:4", "904705:B:4", "904706:B:4", "904707:B:4", "904708:B:4"];

let world: FateWorld;
beforeAll(async () => {
  world = await loadFateWorld();
  for (const [code, card] of await loadPrinted(NIGHTMARE_CODES)) world.cards.set(code, card);
});

// The ledger lines of the records a check runs without.
const removed = (effects: readonly Effect[]): string[] => EFFECTS.filter((effect) => !effects.includes(effect)).flatMap((effect) => effect.lines);

function make(effects: readonly Effect[], layout: FateLayout = {}) {
  const made = fateTable(world, { ...layout, without: removed(effects) });
  return { ...made, state: syncConstants(made.state, made.ctx) };
}
type Table = ReturnType<typeof make>;

// A round goes on by itself after the Travel phase: an enemy engaged with the first seat stops it at its attack, so the table right after the flip is the one a check reads.
const STOP = { engaged: [{ code: "mild", seat: 0 }] } as const;
const L = (code: string, progress = 0) => ({ code, face: "B" as const, progress });
const codeOf = (line: string): string => line.split(":")[0] ?? "";
const choose = (wanted: string) => (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.includes(wanted) ? wanted : (state.window.options[0] ?? "")) : "");
const names = (state: ScenarioState, ids: readonly string[]) => ids.map((id) => state.cards[id]?.code);
const stat = (made: Table, state: ScenarioState, id: string, which: "attack" | "willpower" | "threat") => modifiedStat(state, state.cards[id]!, which, made.ctx.cards);

// The players travel to the Lost Island with this code in the Travel phase; every question the flip opens is answered with `pick`.
function flip(made: Table, code: string, pick?: (state: ScenarioState) => string): Run {
  return finish(send(start(made.state), { type: "Travel", locationId: idOf(made.state, code) }, made.ctx), made.ctx, pick);
}
const lookAction = (made: Table, code: string) => legalIntents(made.state, made.ctx).find((intent): intent is Extract<PlayerIntent, { type: "Trigger" }> => intent.type === "Trigger" && intent.cardId === idOf(made.state, code) && intent.effectId === `${code}:action:1`);

describe("The Lost Island side of the Nightmare locations (904702 to 904708, lines B:2 to B:4)", () => {
  for (const line of ISLAND_BARS) {
    lineSpec(line, "bars a player attachment from the Lost Island in the staging area, and not from the real side", (effects) => {
      const code = codeOf(line);
      const made = make(effects, { staging: [L(code)] });
      expect(attachBlocked(made.state, made.ctx, idOf(made.state, code), "blade")).toBe(true);
      const real = make(effects, { active: code });
      expect(attachBlocked(real.state, real.ctx, idOf(real.state, code), "blade")).toBe(false);
    });
  }
  for (const line of ISLAND_FLIPS) {
    lineSpec(line, "flips the Lost Island to its real side once the players travel to it, and all its progress comes off", (effects) => {
      const code = codeOf(line);
      const state = flip(make(effects, { ...STOP, phase: "Travel", staging: [L(code, 2)] }), code).state;
      expect(state.activeLocation).toBe(idOf(state, code));
      expect(state.cards[idOf(state, code)]?.face).toBe("A");
      expect(state.cards[idOf(state, code)]?.progress).toBe(0);
    });
  }
  for (const line of ISLAND_LOOKS) {
    lineSpec(line, "removes 4 progress to show the facedown side, and the card stays a Lost Island", (effects) => {
      const code = codeOf(line);
      const made = make(effects, { phase: "Planning", staging: [L(code, 5)] });
      const intent = lookAction(made, code);
      expect(intent).toBeDefined();
      const looking = send(start(made.state), intent as PlayerIntent, made.ctx).state;
      expect(looking.window).toMatchObject({ kind: "look", seat: 0, cardIds: [idOf(looking, code)] });
      expect(looking.cards[idOf(looking, code)]?.progress).toBe(1);
      expect(lookAction(make(effects, { phase: "Planning", staging: [L(code, 3)] }), code)).toBeUndefined();
    });
  }
});

describe("Shrine to Morgoth (904702:A:1, 904702:A:2)", () => {
  lineSpec("904702:A:1", "while active nobody draws or searches a deck, and not in the staging area", (effects) => {
    const stat$ = (made: Table, name: string) => made.state.modifiers.some((modifier) => modifier.stat === name);
    const active = make(effects, { active: SHRINE, deckOf: ["c1", "c2"] });
    expect(stat$(active, "cannotDraw") && stat$(active, "noDeckSearch")).toBe(true);
    expect(stat$(make(effects, { staging: [SHRINE], deckOf: ["c1"] }), "cannotDraw")).toBe(false);
  });

  lineSpec("904702:A:2", "once flipped while active every ally in play with a printed cost of 2 or less is exhausted, an objective ally and a ship with no cost counting 0, then each player searches for an Undead enemy", (effects) => {
    const made = make(effects, { ...STOP, phase: "Travel", staging: [L(SHRINE)], play: ["ally1", "ally2", "ally3"], deck: ["f0", "undead", "f3", "undead2"], hand: ["filler"], calphon: "up" });
    const state = flip(made, SHRINE).state;
    expect(state.activeLocation).toBe(idOf(made.state, SHRINE));
    expect(state.cards[idOf(state, "ally1")]?.exhausted).toBe(true);
    expect(state.cards[idOf(state, "ally2")]?.exhausted).toBe(true);
    expect(state.cards[idOf(state, "ally3")]?.exhausted).toBe(false);
    // Calphon, an objective ally with no printed cost, counts 0 and is exhausted; the heroes are not allies.
    expect(state.cards[made.calphon ?? ""]?.exhausted).toBe(true);
    expect(state.cards[made.hero]?.exhausted).toBe(false);
    expect(names(state, state.seats[0]?.engaged ?? []).sort()).toEqual(["mild", "undead"]);
  });
});

describe("Cursed Temple (904703:A:1)", () => {
  lineSpec("904703:A:1", "keeps characters with less than 2 Willpower from readying in the refresh phase while it is the active location", (effects) => {
    const refreshed = (layout: FateLayout) => {
      const made = make(effects, { phase: "Refresh", play: ["ally1"], ...layout });
      const worn = { ...made.state, cards: Object.fromEntries(Object.entries(made.state.cards).map(([id, card]) => [id, ["ally1", "dh1"].includes(card.code) ? { ...card, exhausted: true } : card])) };
      const state = doRefresh(syncConstants(worn, made.ctx), made.ctx, []);
      return (code: string) => state.cards[idOf(state, code)]?.exhausted;
    };
    const active = refreshed({ active: TEMPLE });
    expect(active("ally1")).toBe(true);
    expect(active("dh1")).toBe(false);
    expect(refreshed({ staging: [TEMPLE] })("ally1")).toBe(false);
  });
});

describe("Drowned Graves (904704:A:1)", () => {
  lineSpec("904704:A:1", "once flipped while active the top X cards (2 more than the players) are discarded and each player adds an Undead enemy among them to the staging area", (effects) => {
    const made = make(effects, { ...STOP, phase: "Travel", staging: [L(GRAVES)], deck: ["f0", "undead", "undead2", "f3", "f0", "f0"] });
    const state = flip(made, GRAVES).state;
    expect(state.encounterDeck).toHaveLength(3);
    expect(state.staging.map((id) => state.cards[id]?.code).filter((code) => code === "undead" || code === "undead2")).toHaveLength(1);
  });
});

describe("Flooded Ruins (904705:A:1)", () => {
  lineSpec("904705:A:1", "while active it adds its Threat to the staging area, which overrides the active location's usual exemption", (effects) => {
    const total = (layout: FateLayout) => {
      const made = make(effects, layout);
      return stagingThreat(made.state, made.ctx.cards);
    };
    // Flooded Ruins prints Threat 2 on its real side; with it active the staging area holds that much more than with a plain location active.
    expect(total({ active: RUINS, staging: [{ code: "place" }] }) - total({ active: "place", staging: [{ code: "place" }] })).toBe(world.cards.get(RUINS)?.threat ?? -1);
  });
});

describe("Lush Jungle (904706:A:1, 904706:A:2)", () => {
  lineSpec("904706:A:1", "gives characters -1 Attack and takes ranged away while it is in the staging area", (effects) => {
    const made = make(effects, { staging: [JUNGLE], play: ["archer"] });
    const archer = idOf(made.state, "archer");
    expect(stat(made, made.state, archer, "attack")).toBe(1);
    expect(hasKeyword(made.state, archer, "ranged", made.ctx.cards)).toBe(false);
    const away = make(effects, { staging: [{ code: "place" }], active: JUNGLE, play: ["archer"] });
    expect(stat(away, away.state, idOf(away.state, "archer"), "attack")).toBe(2);
  });

  lineSpec("904706:A:2", "once flipped while active it returns to the staging area unless each player exhausts each ready hero they control", (effects) => {
    const returned = flip(make(effects, { ...STOP, phase: "Travel", staging: [L(JUNGLE)] }), JUNGLE, choose("return")).state;
    expect(returned.activeLocation).toBeNull();
    expect(returned.staging.map((id) => returned.cards[id]?.code)).toEqual([JUNGLE]);
    const exhausted = flip(make(effects, { ...STOP, phase: "Travel", seats: 2, staging: [L(JUNGLE)] }), JUNGLE, choose("exhaust")).state;
    expect(exhausted.activeLocation).toBe(idOf(exhausted, JUNGLE));
    expect([...(exhausted.seats[0]?.heroes ?? []), ...(exhausted.seats[1]?.heroes ?? [])].every((id) => exhausted.cards[id]?.exhausted)).toBe(true);
  });
});

describe("Desecrated Grounds (904707:A:1, 904707:A:2)", () => {
  lineSpec("904707:A:1", "each Undead enemy gets +1 Threat and +1 Attack, in the staging area and engaged, and the copies stack", (effects) => {
    const base = make(effects, { staging: ["undead"] });
    const one = make(effects, { staging: ["undead", DESECRATED] });
    const two = make(effects, { staging: ["undead", DESECRATED, DESECRATED] });
    const read = (made: Table, which: "attack" | "threat") => stat(made, made.state, idOf(made.state, "undead"), which);
    expect(read(one, "threat") - read(base, "threat")).toBe(1);
    expect(read(one, "attack") - read(base, "attack")).toBe(1);
    expect(read(two, "attack") - read(base, "attack")).toBe(2);
    const engaged = make(effects, { engaged: [{ code: "undead", seat: 0 }], staging: [DESECRATED] });
    expect(read(engaged, "attack")).toBe(read(base, "attack") + 1);
  });

  lineSpec("904707:A:2", "once flipped while active 1 damage to each exhausted character", (effects) => {
    const made = make(effects, { ...STOP, phase: "Travel", staging: [L(DESECRATED)], play: ["ally3"], exhaustedCards: [] } as FateLayout);
    const worn = { ...made.state, cards: { ...made.state.cards, [made.hero]: { ...made.state.cards[made.hero]!, exhausted: true } } };
    const state = flip({ ...made, state: worn }, DESECRATED).state;
    expect(state.cards[made.hero]?.damage).toBe(1);
    expect(state.cards[idOf(state, "ally3")]?.damage).toBe(0);
  });
});

describe("Forsaken City (904708:A:1, 904708:A:2)", () => {
  lineSpec("904708:A:1", "each Undead enemy gains immune to player card effects", (effects) => {
    const made = make(effects, { staging: ["undead", FORSAKEN] });
    expect(flagged(made.state, idOf(made.state, "undead"), "immuneToPlayerCards")).toBe(true);
    expect(flagged(make(effects, { staging: ["undead"] }).state, idOf(make(effects, { staging: ["undead"] }).state, "undead"), "immuneToPlayerCards")).toBe(false);
  });

  lineSpec("904708:A:2", "once flipped while active each engaged Undead enemy makes an immediate attack", (effects) => {
    // The Undead enemy is the one that stops the round: its attack is the immediate one, or the combat phase's own.
    const made = make(effects, { phase: "Travel", staging: [L(FORSAKEN)], engaged: [{ code: "undead", seat: 0 }] });
    expect(flip(made, FORSAKEN).state.pendingAttack?.immediate).toBe(true);
  });
});

describe("Guardian of the Golden King (904709:A:1)", () => {
  lineSpec("904709:A:1", "after attackers are declared the first player looks at the bottom card of his own deck, whichever player attacks", (effects) => {
    // Two players: the second seat's characters attack Guardian of the Golden King; the first player, not the attacking player, looks.
    const made = make(effects, { seats: 2, phase: "Combat", engaged: [{ code: GUARDIAN, seat: 1 }], deckOf: ["f3", "f0"] });
    const declared = settle(fireForced({ ...made.state, window: null }, { trigger: "attackersDeclared", seat: 1, cardId: idOf(made.state, GUARDIAN) }, made.ctx, []), made.ctx, []);
    expect(declared.window).toMatchObject({ kind: "look", seat: 0 });
  });
});

describe("Overgrown Steps (904710:A:1, 904710:A:2)", () => {
  lineSpec("904710:A:1", "in the staging area it gives each Uncharted location there +1 Threat, itself excepted", (effects) => {
    const withSteps = make(effects, { staging: [L(RUINS), STEPS] });
    const without = make(effects, { staging: [L(RUINS)] });
    expect(stat(withSteps, withSteps.state, idOf(withSteps.state, RUINS), "threat") - stat(without, without.state, idOf(without.state, RUINS), "threat")).toBe(1);
    expect(stat(withSteps, withSteps.state, idOf(withSteps.state, STEPS), "threat")).toBe(stat(make(effects, { staging: [STEPS] }), make(effects, { staging: [STEPS] }).state, idOf(make(effects, { staging: [STEPS] }).state, STEPS), "threat"));
  });

  lineSpec("904710:A:2", "Travel: every player raises his threat by 2, even at 50 threat", (effects) => {
    const made = make(effects, { ...STOP, phase: "Travel", seats: 2, staging: [STEPS], threat: [28, 26] });
    const state = flip(made, STEPS).state;
    expect([state.seats[0]?.threat, state.seats[1]?.threat]).toEqual([30, 28]);
  });
});

describe("Calphon's Folly (904712:A:2)", () => {
  lineSpec("904712:A:2", "Shadow: the attacker gets +X Attack, X the Threat of the active location, and 0 with none", (effects) => {
    const damage = (layout: FateLayout) => {
      const fight = fateFight(world, FOLLY, "mild", { ...layout, without: removed(effects) }, { undefended: true });
      return fight.run.state.cards[fight.made.hero]?.damage ?? 0;
    };
    // Shrine to Morgoth prints Threat 5 on its real side: 3 Attack and +5 undefended.
    expect(damage({ active: CODES.shrine })).toBe(damage({}) + 5);
    expect(damage({})).toBe(3);
  });
});

describe("The Fate of Númenor Nightmare (904701:A:3)", () => {
  lineSpec("904701:A:3", "a Shrine faceup in the staging area (flipped there by Calphon's Folly) turns back to its Lost Island side when the travel to it is cancelled", (effects) => {
    const layout: FateLayout = { phase: "Travel", uncharted: [], staging: [{ code: CODES.shrine, face: "up", progress: 2 }, L(CODES.lushJungle, 1)], victory: [CODES.floodedRuins, CODES.drownedGraves, CODES.cursedTemple] };
    const made = make(effects, layout);
    const withSetup = { ...made, state: syncConstants(spawn(made.state, SETUP, { zone: "nightmare" }).state, made.ctx) };
    const shrine = idOf(withSetup.state, CODES.shrine);
    const run = send(start(withSetup.state), { type: "Travel", locationId: shrine }, withSetup.ctx);
    expect(run.state.activeLocation ?? null).toBeNull();
    expect(run.state.cards[shrine]?.face).toBe("B");
    expect(run.state.cards[shrine]?.zone).toBe("staging");
    expect(run.state.window).toEqual({ kind: "travel" });
  });
});
