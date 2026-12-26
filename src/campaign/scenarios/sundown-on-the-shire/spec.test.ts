// Rules: rr.forced, rr.reveal, rr.shadow-effects, rr.travel, rr.effects, rr.damage, rr.objective-cards, alep.wolf-deck, alep.errata.307101 (data/rules/entries.json).
import { expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { drive, idOf, legalTargets, opened, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { announce, answer, attack, attackersOf, cardSpecs, count, damageOn, endPhase, flag, quest, resolve, resourcesOn, reveal, side, stat, travel, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for Sundown on the Shire (fell-summer part 2): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). What a row cannot express is in the files beside this one.
const MORNING = "307065";
const SUNSET = "307066";
const MIDDAY = { code: MORNING, upgraded: true } as const;
const NIGHT = { code: SUNSET, upgraded: true } as const;
const sunset = (resources = 0) => ({ code: SUNSET, resources });
const threat = (value: number, seat = 0) => ({ expect: "threat", value, seat }) as const;
const exhausted = (code: string, value = true) => ({ expect: "exhausted", code, value }) as const;
const lost = { expect: "lost" } as const;
const notLost = { expect: "notLost" } as const;
const endOfRound = announce("endOfRound");

const ROWS: readonly Row[] = [
  // 307063 Packleader.
  { line: "307063:A:1", name: "cannot leave the staging area except by being destroyed", layout: { staging: ["307063"] }, act: [], expect: [flag("307063", "cannotLeaveStaging"), flag("307063", "leavesStagingWhenDefeated")] },
  { line: "307063:A:2", name: "every other Wolf enemy gets +1 threat, attack and defense", layout: { staging: ["307063", "307035"] }, act: [], expect: [stat("307035", "attack", 3), stat("307035", "defense", 2), stat("307035", "threat", 3), stat("307063", "attack", 6)] },
  { line: "307063:A:3", name: "a quest phase with little progress: an attack against each player", layout: { stage: "307101", staging: ["307063"], phase: "Quest", seats: 2 }, act: [quest("success"), endPhase], expect: [attackersOf("dh1", ["307063"]), attackersOf("dh3", ["307063"])] },

  // 307064 Woody End: a player engaged with a Wolf reveals nothing.
  { line: "307064:A:1", layout: { seats: 2, phase: "Travel", staging: ["307064"], engaged: ["307036"], piles: { wolfDeck: ["307035", "307037"] } }, act: travel("307064"), expect: [zone("307035", "engaged"), zone("307037", "wolfDeck")] },

  // 307065 Morning and Midday, 307066 Sunset and Night.
  { line: "307065:A:1", layout: { staging: [MORNING, "place"] }, act: [], expect: { expect: "stagingThreat", value: 1 } },
  { line: "307065:A:2", layout: { staging: [MORNING] }, act: endOfRound, expect: side(MORNING, "B") },
  { line: "307065:B:1", name: "the third token: Midday goes and Sunset arrives", layout: { staging: [{ ...MIDDAY, resources: 2 }], setAside: [SUNSET] }, act: endOfRound, expect: [zone(SUNSET, "staging"), zone(MORNING, "removed")] },
  { line: "307065:B:1", name: "an earlier token stays on Midday", layout: { staging: [MIDDAY], setAside: [SUNSET] }, act: endOfRound, expect: [resourcesOn(MORNING, 1), zone(SUNSET, "setAside")] },
  { line: "307066:A:1", name: "raise threat by 3, and the third token flips Sunset", layout: { staging: [sunset(2)] }, act: [endOfRound, answer("threat")], expect: [threat(31), side(SUNSET, "B"), resourcesOn(SUNSET, 0)] },
  { line: "307066:A:1", name: "or engage a Wolf, each player choosing", layout: { seats: 2, staging: [sunset()], piles: { wolfDeck: ["307035", "307036"] } }, act: [endOfRound, answer("wolf"), answer("threat")], expect: [zone("307035", "engaged"), threat(28), threat(31, 1), resourcesOn(SUNSET, 1)] },
  { line: "307066:B:1", name: "threat 2, 2 damage for each engaged Wolf, then a Wolf", layout: { staging: [NIGHT], engaged: ["307036"], piles: { wolfDeck: ["307035"] } }, act: [endOfRound, answer("dh1")], expect: [threat(30), damageOn("dh1", 2), zone("307035", "engaged")] },

  // The Chickens' Fowl effects, triggered by the Time objective.
  { line: "307067:A:2", name: "a token on a Distracting active location", layout: { staging: [MORNING], claimed: [{ code: "307067" }], active: "307028" }, act: endOfRound, expect: resourcesOn("307028", 1) },
  { line: "307068:A:2", name: "a Savage Pup is put into play engaged", layout: { staging: [MORNING], claimed: [{ code: "307068" }], piles: { wolfDeck: ["307035", "307036"] } }, act: endOfRound, expect: zone("307035", "engaged") },
  { line: "307068:A:2", name: "any other Wolf is discarded", layout: { staging: [MORNING], claimed: [{ code: "307068" }], piles: { wolfDeck: ["307036", "307035"] } }, act: endOfRound, expect: [zone("307036", "wolfDiscard"), zone("307035", "wolfDeck")] },
  { line: "307069:A:2", layout: { staging: [MORNING], claimed: [{ code: "307069" }] }, act: [endOfRound, answer("dh2")], expect: damageOn("dh2", 1) },
  { line: "307070:A:2", name: "Midday: threat 1 lower", layout: { staging: [MIDDAY], claimed: [{ code: "307070" }] }, act: endOfRound, expect: [threat(27), exhausted("dh1", false)] },
  { line: "307070:A:2", name: "Sunset: threat 1 lower and another character exhausted", layout: { staging: [sunset()], claimed: [{ code: "307070" }] }, act: [resolve("307070", "triggered"), answer("dh1")], expect: [threat(27), exhausted("dh1"), exhausted("307070", false)] },
  { line: "307070:A:2", name: "Night: only the exhaustion", layout: { staging: [NIGHT], claimed: [{ code: "307070" }] }, act: [resolve("307070", "triggered"), answer("dh1")], expect: [threat(28), exhausted("dh1")] },

  // 307071 Duchess: an attached objective.
  { line: "307071:A:1", name: "damage to her goes to the attached hero", layout: { staging: [MORNING], deck: ["f0"], claimed: [{ code: "307071", by: "dh1" }] }, act: [reveal("307077"), answer("damage")], expect: [damageOn("dh1", 1), damageOn("307071", 0)] },
  { line: "307071:A:2", name: "the named type pays her hero 1 resource", layout: { claimed: [{ code: "307071", by: "dh1" }], deckOf: ["event"] }, act: [resolve("307071", "triggered"), answer("event")], expect: [resourcesOn("dh1", 1), count("event", "discard", 1)] },

  // 307072 Bloodfeather.
  { line: "307072:A:1", name: "considered engaged while staged, and no optional engagement", layout: { staging: ["307072"] }, act: [], expect: [flag("307072", "engagedWithAll"), flag("307072", "cannotBeOptionallyEngaged")] },
  { line: "307072:A:2", name: "only Chickens defend", layout: { staging: ["307072"] }, act: [], expect: flag("307072", "sundownChickenDefenders") },

  // 307073 Hungry Wolf: its damage goes on a Chicken of the defending player.
  { line: "307073:A:1", layout: { claimed: [{ code: "307069" }] }, act: attack("307073", { undefended: true }), expect: [damageOn("307069", 3), damageOn("dh1", 0)] },

  // 307074 'Short' Conversation.
  { line: "307074:A:1", name: "Morning flips as at the end of the round", layout: { staging: [MORNING] }, act: reveal("307074"), expect: side(MORNING, "B") },
  { line: "307074:A:1", name: "Night: to the victory display", layout: { stage: "307100", staging: [NIGHT], deck: ["f0"] }, act: reveal("307074"), expect: zone("307074", "victory") },
  { line: "307074:A:1", name: "a Sunset it flips to Night does not send it to the victory display", layout: { stage: "307100", staging: [sunset(2)], deck: ["f0"] }, act: [reveal("307074"), answer("threat")], expect: [side(SUNSET, "B"), zone("307074", "encounterDiscard")] },

  // 307075 Sundown on the Shire: a Wolf now, and in Sunset its surge is a Wolf too.
  { line: "307075:A:1", name: "a Wolf, then in Sunset the surge reveals another", layout: { staging: [sunset()], deck: ["f0"], piles: { wolfDeck: ["307035", "307036"] } }, act: reveal("307075"), expect: [zone("307035", "staging"), zone("307036", "staging"), zone("f0", "encounterDeck")] },

  // 307076 It Ate What?.
  { line: "307076:A:1", name: "2 attachments", layout: { attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh2" }] }, act: [reveal("307076"), answer("two")], expect: count("attachment", "discard", 2) },
  { line: "307076:A:2", layout: { attached: [{ code: "attachment", to: "dh1" }] }, act: attack("f0", { shadow: "307076" }), expect: count("attachment", "discard", 1) },

  // 307077 Sly Fox.
  { line: "307077:A:1", name: "a character is exhausted", layout: { staging: [MORNING], claimed: [{ code: "307067" }] }, act: [reveal("307077"), answer("exhaust"), answer("dh1")], expect: [exhausted("dh1"), damageOn("307067", 0), zone("307077", "staging")] },
  { line: "307077:A:1", name: "Night: both, and the Fox goes", layout: { stage: "307100", staging: [NIGHT], deck: ["f0"], claimed: [{ code: "307067" }] }, act: [reveal("307077"), answer("dh1")], expect: [exhausted("dh1"), damageOn("307067", 1), zone("307077", "encounterDiscard")] },
  { line: "307077:A:2", layout: { staging: [sunset()], claimed: [{ code: "307067" }] }, act: attack("f0", { shadow: "307077" }), expect: damageOn("307067", 1) },

  // 307078 Peck and Scratch.
  { line: "307078:A:1", name: "2 damage", layout: { staging: [MORNING] }, act: [reveal("307078"), answer("dh1")], expect: damageOn("dh1", 2) },
  { line: "307078:A:1", name: "3 damage in Sunset", layout: { staging: [sunset()] }, act: [reveal("307078"), answer("dh1")], expect: damageOn("dh1", 3) },
  { line: "307078:A:2", name: "the Chicken's Attack as damage on the attacker", layout: { claimed: [{ code: "307069" }] }, act: attack("f3", { shadow: "307078" }), expect: damageOn("f3", 2) },

  // 307079 Fowl Attention.
  { line: "307079:A:1", name: "the engaged Wolf returns and attacks the first player", layout: { engaged: ["307036"], piles: { wolfDeck: ["307035"] } }, act: [reveal("307079"), endPhase], expect: [zone("307036", "staging"), attackersOf("dh1", ["307036"]), zone("307035", "wolfDeck")] },
  { line: "307079:A:1", name: "no Wolf engaged: a Wolf is revealed", layout: { piles: { wolfDeck: ["307035"] } }, act: reveal("307079"), expect: zone("307035", "staging") },
  { line: "307079:A:2", name: "+2 Attack in Sunset", layout: { staging: [sunset()] }, act: attack("f0", { shadow: "307079", undefended: true }), expect: damageOn("dh1", 3) },

  // 307099 Journey to Woodhall.
  { line: "307099:B:1", layout: { stage: "307099", seats: 2, deck: ["f0", "307028", "f0", "307029"] }, act: resolve("307099", "whenRevealed"), expect: [zone("307028", "staging"), zone("307029", "staging"), count("f0", "encounterDiscard", 2)] },
  { line: "307099:B:2", name: "Night loses", layout: { stage: "307099", staging: [NIGHT] }, act: endOfRound, expect: lost },
  { line: "307099:B:2", name: "a Chicken leaving play loses", layout: { stage: "307099", staging: [MORNING], deck: ["f0"], claimed: [{ code: "307067" }] }, act: [reveal("307077"), answer("damage"), reveal("307077"), answer("damage")], expect: lost },

  // 307100 Searching Woody End.
  { line: "307100:A:1", name: "Woody End arrives, and in Sunset a Wolf per player", layout: { seats: 2, stage: "307100", staging: [sunset()], setAside: ["307064"], piles: { wolfDeck: ["307035", "307036", "307037"] } }, act: resolve("307100", "whenRevealed"), expect: [zone("307064", "staging"), zone("307035", "staging"), zone("307036", "staging"), zone("307037", "wolfDeck")] },
  { line: "307100:B:1", layout: { stage: "307100", staging: [MORNING], deck: ["f0"], claimed: [{ code: "307067" }] }, act: [reveal("307077"), answer("damage"), reveal("307077"), answer("damage")], expect: lost },

  // 307101 Ambushed at the Campsite.
  { line: "307101:A:1", name: "each player engages a Wolf and Packleader arrives", layout: { seats: 2, stage: "307101", setAside: ["307063"], piles: { wolfDeck: ["307035", "307036"] } }, act: resolve("307101", "whenRevealed"), expect: [zone("307035", "engaged"), zone("307036", "engaged"), zone("307063", "staging")] },
  { line: "307101:B:1", layout: { stage: "307101", staging: ["307063"] }, act: [], expect: flag("307063", "engagedWithFirst") },
  { line: "307101:B:2", layout: { stage: "307101", staging: [MORNING], deck: ["f0"], claimed: [{ code: "307067" }] }, act: [reveal("307077"), answer("damage"), reveal("307077"), answer("damage")], expect: [zone("307067", "removed"), threat(31), notLost] },
  { line: "307101:B:3", name: "Packleader in the victory display wins", layout: { stage: "307101", victory: ["307063"] }, act: endOfRound, expect: { expect: "won" } },
  { line: "307101:B:3", name: "else stage 4", layout: { stage: "307101", staging: ["307063"] }, act: endOfRound, expect: zone("307102", "questStage") },

  // 307102 Flight to Woodhall.
  { line: "307102:A:1", layout: { seats: 2, stage: "307102", discard: ["f0"], piles: { wolfDeck: ["307035", "307036"] } }, act: resolve("307102", "whenRevealed"), expect: [count("f0", "encounterDeck", 1), zone("307035", "staging"), zone("307036", "staging")] },
  { line: "307102:B:1", name: "15 quest points per player, reveals from the Wolf deck", layout: { seats: 2, stage: "307102" }, act: [], expect: [stat("307102", "questPoints", 30), flag("table", "sundownWolfReveals")] },
  { line: "307102:B:2", layout: { stage: "307102", staging: [MORNING], deck: ["f0"], claimed: [{ code: "307067" }] }, act: [resolve("307077", "whenRevealed"), answer("damage"), resolve("307077", "whenRevealed"), answer("damage")], expect: [zone("307067", "removed"), notLost] },
  { line: "307102:B:3", layout: { stage: "307102" }, act: announce("questCardDefeated", "307102"), expect: { expect: "won" } },
];

cardSpecs("sundown-on-the-shire", ROWS);

// Pig is a Chicken and an objective ally with combat stats, so a character; the heroes, the plain ally and the hero under Duchess are no Chickens.
lineSpec("307072:A:2", "Bloodfeather's defense is offered a Chicken character alone", (effects) => {
  const made = tableFromLayout("sundown-on-the-shire", { phase: "Combat", staging: ["307072"], claimed: [{ code: "307067" }, { code: "307071", by: "dh1" }], play: ["ally"], deck: ["f0", "f0"] }, { effects });
  const attacked = drive(made, opened(made), (state) => state.window?.kind === "defense").state;
  expect(attacked.pendingAttack?.enemyId).toBe(idOf(attacked, "307072"));
  expect(legalTargets(attacked, { type: "DeclareDefender" }, made.ctx)).toEqual([idOf(attacked, "307067")]);
});
