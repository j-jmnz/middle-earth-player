// Rules: rr.when, rr.forced, rr.shadow-effects, rr.damage, rr.cost, rr.cannot, rr.attachment-cards, faq.lasting-effects (data/rules/entries.json).
import { describe, it } from "vitest";

import { announce, answer, attack, attachedTo, cardSpecs, damageOn, defend, handCount, progressOn, reveal, stat, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for the Journey in the Dark Nightmare deck: one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). What a row cannot say is a test in lines.test.ts titled with the line id.
const BALROG = "142044";
const ROWS: readonly Row[] = [
  { line: "906502:A:2", name: "Forced: when Slab-bearer is destroyed an enemy discarded from the top of the encounter deck is added to the staging area", layout: { staging: ["906502"], deck: ["f3", "f0"] }, act: announce("enemyDestroyed", "906502"), expect: [zone("f3", "staging"), zone("f0", "encounterDeck")] },
  { line: "906502:A:2", name: "Forced: a discarded card that is not an enemy stays in the encounter discard pile", layout: { staging: ["906502"], deck: ["place", "f0"] }, act: announce("enemyDestroyed", "906502"), expect: [zone("place", "encounterDiscard"), zone("f0", "encounterDeck")] },
  { line: "906503:A:2", name: "When Revealed: the card discarded from the hand is a random one and X damage is assigned for its cost", layout: { hand: ["c2"], deck: ["f0"] }, act: [reveal("906503"), answer("dh1")], expect: [zone("c2", "discard"), handCount(0), damageOn("dh1", 2)] },
  { line: "906504:A:1", name: "Glowing Fissure's Threat is 1 more than the number of damaged characters", layout: { staging: ["906504"], play: [{ code: "ally", damage: 1 }] }, act: [], expect: stat("906504", "threat", 2) },
  { line: "906504:A:2", name: "Forced: after a player commits characters he deals 1 damage to a character he controls", layout: { phase: "Quest", staging: ["906504"], committed: ["dh1"] }, act: announce("stagingStepBegins"), expect: [damageOn("dh1", 1), damageOn("dh2", 0)] },
  { line: "906505:A:1", name: "While Darkened Mine is in the staging area no progress is placed on the locations there, itself included", layout: { staging: ["906505", "place"] }, act: [], expect: [stat("place", "noProgressPlaced", 1), stat("906505", "noProgressPlaced", 1)] },
  { line: "906505:A:2", name: "Shadow: the defending player discards a random card from his hand", layout: { hand: ["filler"] }, act: attack("f3", { shadow: "906505", undefended: true }), expect: handCount(0) },
  { line: "906506:A:2", name: "Shadow: Fiery Whip attaches to The Balrog when it is the attacker", layout: {}, act: attack(BALROG, { shadow: "906506", undefended: true }), expect: [zone("906506", "attached"), attachedTo("906506", BALROG)] },
  { line: "906507:A:2", name: "Shadow: Flaming Sword attaches to The Balrog when it is the attacker", layout: {}, act: attack(BALROG, { shadow: "906507", undefended: true }), expect: [zone("906507", "attached"), attachedTo("906507", BALROG)] },
  { line: "906508:A:1", name: "When Revealed: a questing character takes 1 damage and the damaged get -2 Willpower", layout: { phase: "Quest", committed: ["dh1"], deck: ["f0"] }, act: reveal("906508"), expect: [damageOn("dh1", 1), stat("dh1", "willpower", 0)] },
  { line: "906508:A:2", name: "Shadow: 1 damage to the defending character", layout: {}, act: [attack("f3", { shadow: "906508" }), defend("dh2")], expect: [damageOn("dh2", 1), damageOn("dh1", 0)] },
  { line: "906509:A:2", name: "When Revealed: the revealing player may deal 1 damage to each character he controls", layout: { deck: ["f0"] }, act: [reveal("906509"), answer("damage")], expect: [damageOn("dh1", 1), damageOn("dh2", 1)] },
  { line: "906509:A:3", name: "Shadow: a destroyed character removes all progress from the quest", layout: { progress: 3, play: ["ally"] }, act: [attack(BALROG, { shadow: "906509" }), defend("ally")], expect: progressOn("142040", 0) },
];

if (ROWS.length > 0) cardSpecs("journey-in-the-dark", ROWS);
else describe("journey-in-the-dark card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
