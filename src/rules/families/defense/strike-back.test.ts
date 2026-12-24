import { describe, expect, it } from "vitest";

import { RECORDS } from "../../../effects/authored/families/defense.ts";
import { beginEnemyAttack } from "../../combat/combat.ts";
import { definePrinted } from "../../core/printed.ts";
import { moveCard } from "../../core/zones.ts";
import { legalIntents, type PlayerIntent } from "../../engine/reduce.ts";
import { enemy, hero, offered, recordsOf, send, table, until } from "./table.ts";

// Rules: rr.immune, faq.immune-expanded, rr.cost, rr.step-6-8-3 (data/rules/entries.json); ledger lines 142014:A:3, 19001:A:2, 17081:A:1 and 12111:A:1;
// ruling 3.371 (data/rulings/index.json): Grimbeorn cannot use his ability against an enemy that is immune to player card effects.
// The cards that answer the attack of one enemy, by where that enemy is and by its immunity.

const ANDURIL = "142014";
const GRIMBEORN = "19001";
const FASTRED = "17081";
const TERRIBLE = "12111";

type Where = "staging" | "enemies" | "activeLocation";

const sword = definePrinted({ code: ANDURIL, name: "Andúril", type: "attachment", sphere: "neutral", cost: 3 });
const terrible = definePrinted({ code: TERRIBLE, name: "Terrible to Behold", type: "event", sphere: "tactics", cost: 0 });

// One enemy attacks from where it is, and the card's hero (the attached one, the card itself or a Noble hero) defends. The run stops where the card's Response is offered.
function defended(code: string, where: Where, immune = false) {
  const heroCode = code === GRIMBEORN || code === FASTRED ? code : "noble";
  const built = table({
    cards: [hero(heroCode, { attack: 4, defense: 3, health: 9, traits: ["Noble"] }), sword, terrible, enemy("orc", { attack: 2, defense: 3, health: 9, keywords: { immuneToPlayerCardEffects: immune } })],
    effects: recordsOf(RECORDS, code),
    heroes: [{ code: heroCode }],
    attachments: code === ANDURIL ? [{ code, host: heroCode }] : [],
    hand: code === TERRIBLE ? [{ code }] : [],
    [where === "enemies" ? "enemies" : "staging"]: [{ code: "orc" }],
  });
  // An active location that is an enemy too attacks from its slot (Secrets of the Old Forest).
  const placed = where === "activeLocation" ? moveCard(built.state, built.ids.orc!, { zone: "activeLocation" }) : built.state;
  const begun = beginEnemyAttack({ ...placed, phase: "Combat", window: null }, 0, built.ids.orc!, built.ctx, [], { fromStaging: where !== "enemies" });
  const declared = send(until(begun, built.ctx, (state) => state.window?.kind === "defense"), { type: "DeclareDefender", defenderId: built.ids[heroCode]! }, built.ctx);
  const state = until(declared, built.ctx, (_state, legal) => offered(legal, `${code}:response:1`), 6);
  const trigger = (payments?: { heroId: string; amount: number }[]) => send(state, { type: "Trigger", cardId: built.ids[code]!, effectId: `${code}:response:1`, ...(payments ? { payments } : {}) } as PlayerIntent, built.ctx);
  return { ids: built.ids, heroId: built.ids[heroCode]!, state, offered: offered(legalIntents(state, built.ctx), `${code}:response:1`), trigger };
}

describe("the counterattack against the enemy that just attacked", () => {
  it.each<Where>(["staging", "enemies"])("Andúril's hero attacks it where it is (%s)", (where) => {
    const run = defended(ANDURIL, where);
    expect(run.offered).toBe(true);
    const struck = run.trigger();
    expect(struck.cards[run.ids[ANDURIL]!]?.exhausted).toBe(true);
    expect(struck.cards[run.ids.orc!]).toMatchObject({ zone: where === "staging" ? "staging" : "engaged", damage: 1 });
  });

  it.each<Where>(["staging", "enemies"])("Grimbeorn attacks it where it is, with -2 Defense for this attack (%s)", (where) => {
    const run = defended(GRIMBEORN, where);
    expect(run.offered).toBe(true);
    const struck = run.trigger([{ heroId: run.heroId, amount: 1 }]);
    expect(struck.cards[run.heroId]?.resources).toBe(2);
    expect(struck.cards[run.ids.orc!]).toMatchObject({ zone: where === "staging" ? "staging" : "engaged", damage: 3 });
    expect(struck.modifiers.filter((modifier) => modifier.stat === "defense")).toEqual([]);
  });

  it.each([ANDURIL, GRIMBEORN].flatMap((code) => [[code, "staging"], [code, "enemies"]] as const))("%s is not offered against an immune enemy (%s, ruling 3.371)", (code, where) => {
    expect(defended(code, where, true).offered).toBe(false);
  });
});

describe("a return of the attacking enemy to the staging area", () => {
  it("Fastred lowers the threat by 2 for an engaged enemy he returns, and is not offered when he cannot return it (rr.cost)", () => {
    const run = defended(FASTRED, "enemies");
    expect(run.offered).toBe(true);
    const returned = run.trigger();
    expect(returned.cards[run.ids.orc!]?.zone).toBe("staging");
    expect(returned.seats[0].threat).toBe(18);
    expect(defended(FASTRED, "staging").offered).toBe(false);
    expect(defended(FASTRED, "activeLocation").offered).toBe(false);
    expect(defended(FASTRED, "enemies", true).offered).toBe(false);
  });

  it("Terrible to Behold answers the attack of an engaged enemy only, and not of an immune one", () => {
    const run = defended(TERRIBLE, "enemies");
    expect(run.offered).toBe(true);
    const canceled = run.trigger([]);
    expect(canceled.cards[run.ids.orc!]?.zone).toBe("staging");
    expect(canceled.cards[run.heroId]?.damage).toBe(0);
    expect(defended(TERRIBLE, "staging").offered).toBe(false);
    expect(defended(TERRIBLE, "activeLocation").offered).toBe(false);
    expect(defended(TERRIBLE, "enemies", true).offered).toBe(false);
  });
});
