// Rules: rr.attachment-cards, rr.cannot, rr.action, rr.ready, rr.exhausted (data/rules/entries.json).
// The player cards of the six Oaths of the Rohirrim packs (301xxx to 306xxx; A Long-extended Party, docs/scenarios/oaths-of-the-rohirrim.md) whose template-generated records are live,
// written from the printed lines (data/printed/player-cards.json, read against the publisher's pictures). Each pack's later cards extend this file:
// Gavin 301011:A:1, Box of Earth 302043:A:2, Guided by Fate 302051:A:1, Half-pint 303076:A:1, Pint 303078:A:2, Relic of Nargothrond 304108:A:2,
// Onward Into Battle 304109:A:1 and A:2, Hunting Dogs 305148:A:2, Beorning Pony 305149:A:1, Elendilmir 306187:A:2, Andúril 306191:A:4.
import { beforeAll, describe, expect } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { updateCard } from "../../rules/core/state.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { lineDefault, lineSpec } from "../../../test/harness/line-spec.ts";
import { begin, idsOf, type Run, type Table } from "../../../test/harness/scene.ts";
import { hosts, playerTableFor, sendUnledgered, stat, triggers } from "../../../test/harness/player-table.ts";

const GAVIN = "301011";
const BOX = "302043";
const FATE = "302051";
const HALFPINT = "303076";
const PINT = "303078";
const RELIC = "304108";
const ONWARD = "304109";
const DOGS = "305148";
const PONY = "305149";
const ELENDILMIR = "306187";
const ANDURIL = "306191";
// Thengel (Rohan, Noble, Warrior) and Herubrand (Rohan, Warrior) are Warrior heroes; Aragorn (Dúnedain, Noble, Ranger) is not. The Deeping Bowman is a Rohan Warrior ally.
const THENGEL = "300003";
const HERUBRAND = "300004";
const ARAGORN = "01001";
const BOWMAN = "300005";
// A far enemy in the staging area: the encounter phase opens with its optional engagement, and the player declines.
const LURKER = "lurker";

let base: Awaited<ReturnType<typeof starterBase>>;

const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([GAVIN, BOX, FATE, HALFPINT, PINT, RELIC, ONWARD, DOGS, PONY, ELENDILMIR, ANDURIL, THENGEL, HERUBRAND, ARAGORN, BOWMAN]))]);
  cards.set(LURKER, definePrinted({ code: LURKER, name: "Lurker", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 0, health: 9 }));
  base = { ...starter, cards };
});

// The hosts the engine offers for an attachment held in hand, with a hero (Thengel), the Rohan ally and the creature ally `ally` in play.
function offered(effects: readonly Effect[], attachment: string, ally?: string): { tab: Table; hosts: string[] } {
  const tab = table(effects, { heroes: [{ code: THENGEL, seat: 0 }], allies: [{ code: BOWMAN, seat: 0 }, ...(ally ? [{ code: ally, seat: 0 }] : [])], hand: [{ code: attachment, seat: 0 }] });
  return { tab, hosts: hosts(tab, idsOf(tab, attachment)) };
}

describe("Gavin (301011:A:1)", () => {
  // "Cannot have attachments.": Half-pint (attach to a character) goes on the Bowman and not on Gavin.
  lineSpec("301011:A:1", "Gavin: cannot have attachments", (effects) => {
    const { tab, hosts: offer } = offered(effects, HALFPINT, GAVIN);
    expect(offer).toContain(idsOf(tab, BOWMAN));
    expect(offer).not.toContain(idsOf(tab, GAVIN));
  });
});

describe("Hunting Dogs and Beorning Pony (305148:A:2, 305149:A:1)", () => {
  // "Cannot have attachments.": the same for both allies.
  lineSpec("305148:A:2", "Hunting Dogs: cannot have attachments", (effects) => {
    const { tab, hosts: offer } = offered(effects, HALFPINT, DOGS);
    expect(offer).toContain(idsOf(tab, BOWMAN));
    expect(offer).not.toContain(idsOf(tab, DOGS));
  });

  lineSpec("305149:A:1", "Beorning Pony: cannot have attachments", (effects) => {
    const { tab, hosts: offer } = offered(effects, HALFPINT, PONY);
    expect(offer).toContain(idsOf(tab, BOWMAN));
    expect(offer).not.toContain(idsOf(tab, PONY));
  });
});

describe("Attach to a hero (302043:A:2, 302051:A:1, 303078:A:2, 306187:A:2)", () => {
  // "Attach to a hero.": only Thengel is offered, not the ally. Without the record the attachment may go on any character.
  for (const [line, code, name] of [["302043:A:2", BOX, "Box of Earth"], ["302051:A:1", FATE, "Guided by Fate"], ["303078:A:2", PINT, "Pint"], ["306187:A:2", ELENDILMIR, "Elendilmir"]] as const) {
    lineSpec(line, `${name}: attach to a hero`, (effects) => {
      const { tab, hosts: offer } = offered(effects, code);
      expect(offer).toEqual([idsOf(tab, THENGEL)]);
    });
  }
});

describe("Half-pint (303076:A:1)", () => {
  // "Attach to a character.": the default for an attachment, so the hero and the ally are both offered.
  lineDefault("303076:A:1", "Half-pint: attach to a character", (effects) => {
    const { tab, hosts: offer } = offered(effects, HALFPINT);
    expect(offer).toEqual([idsOf(tab, THENGEL), idsOf(tab, BOWMAN)].sort());
  });
});

describe("Onward Into Battle (304109:A:1, A:2)", () => {
  // "Attach to a Warrior hero.": Thengel and Herubrand are offered, Aragorn (a Ranger) and the Warrior ally are not.
  lineSpec("304109:A:1", "Onward Into Battle: attach to a Warrior hero", (effects) => {
    const tab = table(effects, { heroes: [{ code: THENGEL, seat: 0 }, { code: HERUBRAND, seat: 0 }, { code: ARAGORN, seat: 0 }], allies: [{ code: BOWMAN, seat: 0 }], hand: [{ code: ONWARD, seat: 0 }] });
    expect(hosts(tab, idsOf(tab, ONWARD))).toEqual([idsOf(tab, THENGEL), idsOf(tab, HERUBRAND)].sort());
  });

  // "Encounter Action: Exhaust Onward Into Battle to ready attached hero.": in the encounter phase, Onward exhausts and the exhausted Thengel readies;
  // the Action is not offered in the planning phase.
  lineSpec("304109:A:2", "Onward Into Battle: encounter action, exhaust it to ready the attached hero", (effects) => {
    const scene = { heroes: [{ code: THENGEL, seat: 0 }], attached: [{ code: ONWARD, host: THENGEL }] };
    const tab = table(effects, { ...scene, start: "encounter", staging: [LURKER] });
    const [hero, card] = [idsOf(tab, THENGEL), idsOf(tab, ONWARD)];
    const open = sendUnledgered(begin(updateCard(tab.state, hero, { exhausted: true })), { type: "DeclineEngage" }, tab.ctx);
    expect(triggers(open.state, tab)).toContain("304109:action:1");
    const run: Run = sendUnledgered(open, { type: "Trigger", cardId: card, effectId: "304109:action:1" }, tab.ctx);
    expect(run.state.cards[card]?.exhausted).toBe(true);
    expect(run.state.cards[hero]?.exhausted).toBe(false);
    const planning = table(effects, scene);
    expect(triggers(updateCard(planning.state, idsOf(planning, THENGEL), { exhausted: true }), planning)).not.toContain("304109:action:1");
  });
});

describe("Relic of Nargothrond (304108:A:2)", () => {
  // "Attached character gets +1 Defense.": Thengel's Defense is the printed one plus 1 with the Relic, and the printed one without it.
  lineSpec("304108:A:2", "Relic of Nargothrond: attached character gets +1 Defense", (effects) => {
    const bare = table(effects, { heroes: [{ code: THENGEL, seat: 0 }] });
    const worn = table(effects, { heroes: [{ code: THENGEL, seat: 0 }], attached: [{ code: RELIC, host: THENGEL }] });
    const before = stat(bare.state, bare, idsOf(bare, THENGEL), "defense");
    expect(stat(worn.state, worn, idsOf(worn, THENGEL), "defense")).toBe(before + 1);
  });
});

describe("Andúril (306191:A:4)", () => {
  // "Action: Exhaust Andúril to ready attached hero.": Andúril exhausts and the exhausted Thengel readies.
  lineSpec("306191:A:4", "Andúril: exhaust it to ready the attached hero", (effects) => {
    const tab = table(effects, { heroes: [{ code: THENGEL, seat: 0 }], attached: [{ code: ANDURIL, host: THENGEL }] });
    const [hero, sword] = [idsOf(tab, THENGEL), idsOf(tab, ANDURIL)];
    const open = begin(updateCard(tab.state, hero, { exhausted: true }));
    expect(triggers(open.state, tab)).toContain("306191:action:1");
    const run = sendUnledgered(open, { type: "Trigger", cardId: sword, effectId: "306191:action:1" }, tab.ctx);
    expect(run.state.cards[sword]?.exhausted).toBe(true);
    expect(run.state.cards[hero]?.exhausted).toBe(false);
  });
});
