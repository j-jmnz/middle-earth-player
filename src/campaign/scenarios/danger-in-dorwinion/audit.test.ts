// Rules: rr.forced, rr.then, rr.explored, rr.limits, rr.engaged, rr.optional-engagement, rr.shadow-effects, rr.guarded (data/rules/entries.json); docs/scenarios/vengeance-of-mordor/danger-in-dorwinion.md.
// An audit of Danger in Dorwinion (card-audit): each test is built from the printed words, the rule spans and the readings of the scenario's file, on the smallest table of the scene kit, and runs again without its line's records and must fail there
// (a card-spec row or `lineSpec`). A case that holds with and without the records (the condition is false, so the record does nothing) is a plain test, listed apart.
import { describe, expect, it } from "vitest";
import type { Effect } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { drive, legalIntents, fightEnemy, legalTargets, opened, fight, finish, idOf, idsOf, opening, resolveRecords, revealFromTop, send, tableFromLayout, zoneOf, type Layout } from "../../../../test/harness/scene-kit.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { rowProblems, attachedTo, cardSpecs, announce, answer, attack, defend, count, damageOn, deckCount, endPhase, endRound, flag, handCount, lost, lostBecause, notLost, window, quest, resourcesOn, reveal, resolve, stagingThreat, threat, travel, zone, stat, type Row } from "../../../../test/harness/card-spec.ts";

const SID = "danger-in-dorwinion";
const STAGES = ["21077", "21078", "21079"] as const;
const NUMENOREAN = "21032";
const G = { stages: STAGES, phase: "Quest" } as const;

const rows: Row[] = [
  // Stage gates (21077:B:2, 21078:B:2): the stage holding its quest points waits for the resources.
  { line: "21077:B:2", name: "with 1 resource the stage holding its quest points is not defeated", layout: { ...G, stage: "21077", side: "B", progress: 5, timeCounters: 1 }, act: quest("success"), expect: zone("21077", "questStage") },
  { line: "21078:B:2", name: "with 3 resources and one player (4 needed) the stage is not defeated by any progress", layout: { ...G, stage: "21078", side: "B", timeCounters: 3 }, act: quest("success"), expect: zone("21078", "questStage") },
  { line: "21078:B:2", name: "two players need 5 resources: 4 hold the stage", layout: { ...G, seats: 2, stage: "21078", side: "B", timeCounters: 4 }, act: quest("success"), expect: zone("21078", "questStage") },
  { line: "21077:B:1", name: "the active location explored by the quest places 1 resource on the stage", layout: { ...G, stage: "21077", side: "B", active: "place" }, act: quest("success"), expect: resourcesOn("21077", 1) },
  { line: "21078:B:1", name: "the active location explored reveals 1 encounter card (the quest phase ends, then the encounter phase reveals the second), then places 1 resource", layout: { ...G, stage: "21078", side: "B", active: "place", deck: ["f0", "f0", "f0"] }, act: quest("success"), expect: [resourcesOn("21078", 1), count("f0", "staging", 2), deckCount(1)] },
  { line: "21078:B:1", name: "then: the resource is placed even if the revealed card is a treachery (the reveal resolved)", layout: { ...G, stage: "21078", side: "B", active: "place", deck: ["treachery", "f0"] }, act: quest("success"), expect: resourcesOn("21078", 1) },
  // Enemies.
  { line: "21030:A:3", name: "after Priest of Sauron destroys an ally each of two players raises threat by 2", layout: { seats: 2, threat: [30, 30], play: [{ code: "ally", damage: 1 }], deck: ["f0"] }, act: [attack("21030"), defend("ally")], expect: [zone("ally", "discard"), threat(32, 0), threat(32, 1)] },
  { line: "21031:A:2", name: "a location revealed from the encounter deck: the Governor engages the first player (seat 2) and attacks him", layout: { seats: 2, firstPlayer: 1, staging: ["21031"], deck: ["place", "f0", "f0"] }, act: reveal("place"), expect: [zone("21031", "engaged"), window("defense")] },
  { line: "21031:A:2", name: "an engaged Governor moves to the first player, who is attacked", layout: { seats: 2, firstPlayer: 1, engaged: [{ code: "21031", seat: 0 }], deck: ["place", "f0", "f0"] }, act: reveal("place"), expect: [zone("21031", "engaged"), window("defense")] },
  { line: "21038:A:1", name: "each player discards all allies from hand; with none discarded each player raises threat by 2 (doomed 2)", layout: { seats: 2, threat: [30, 30] }, act: reveal("21038"), expect: [threat(32, 0), threat(32, 1)] },
  { line: "21038:A:1", name: "allies are discarded from every hand and then no doomed", layout: { seats: 2, threat: [30, 30], hand: [{ code: "ally", seat: 0 }, { code: "ally", seat: 1 }] }, act: reveal("21038"), expect: [count("ally", "discard", 2), threat(30, 0), threat(30, 1)] },
  { line: "21038:A:2", name: "shadow: the defending player discards an attachment he controls", layout: { attached: [{ code: "attachment", to: "dh1" }], deck: ["f0"] }, act: attack("f0", { shadow: "21038", undefended: true }), expect: [zone("attachment", "discard")] },
  { line: "21039:A:1", name: "When Revealed: attaches to the ally in play, which becomes an enemy engaged with its owner", layout: { play: ["ally"] }, act: reveal("21039"), expect: [attachedTo("21039", "ally~enemy"), zone("ally~enemy", "engaged")] },
  { line: "21040:A:1", name: "option threat: each of two players raises threat by the active location's Threat (2)", layout: { seats: 2, threat: [30, 30], active: "place", deck: ["f0"] }, act: [reveal("21040"), answer("threat")], expect: [threat(32, 0), threat(32, 1), zone("21040", "staging")] },
  { line: "21040:A:1", name: "option attack: it attacks the first player (seat 2) from the staging area and stays there", layout: { seats: 2, firstPlayer: 1, threat: [30, 30], active: "place", deck: ["f0"] }, act: [reveal("21040"), answer("attack")], expect: [window("defense"), threat(30, 1), zone("21040", "staging")] },
  { line: "21041:A:2", name: "after it is added to the staging area it engages the first player (seat 2)", layout: { seats: 2, firstPlayer: 1, staging: ["21043"], threat: [30, 30], deck: ["21041", "f0"] }, act: reveal("21041"), expect: [zone("21041", "engaged"), threat(31, 1), threat(30, 0)] },
  { line: "21041:A:3", name: "after the engaged player raises his threat it makes an immediate attack", layout: { threat: [30, 30], active: "place", engaged: ["21041"], deck: ["21040", "f0"] }, act: [reveal("21040"), answer("threat")], expect: [window("defense")] },
  { line: "21042:A:3", name: "shadow, first option: the defending player raises threat by 2", layout: { threat: [30, 30], deck: ["f0"] }, act: [attack("f3", { shadow: "21042", undefended: true }), answer("threat")], expect: [threat(32, 0), stat("f3", "cannotTakeDamage", 0)] },
  { line: "21042:A:3", name: "shadow, second option: the attacker cannot take damage this round and threat stays", layout: { threat: [30, 30], deck: ["f0"] }, act: [attack("f3", { shadow: "21042", undefended: true }), answer("damage")], expect: [threat(30, 0), stat("f3", "cannotTakeDamage", 1)] },
  { line: "21044:A:2", name: "shadow: the defending player raises threat by the enemies engaged with him, the attacker included (2)", layout: { threat: [30, 30], engaged: ["f3"], deck: ["f0"] }, act: attack("f0", { shadow: "21044", undefended: true }), expect: [threat(32, 0)] },
  { line: "21045:A:1", name: "+1 Attack and +1 Defense for each resource, at most +3", layout: { engaged: [{ code: "21045", resources: 5 }] }, act: [], expect: [stat("21045", "attack", 6), stat("21045", "defense", 4)] },
  { line: "21045:A:2", name: "after its engaged player raises his threat it gets 1 resource; the other player's raise adds none", layout: { seats: 2, threat: [30, 30], active: "place", engaged: [{ code: "21045", seat: 1 }], deck: ["21040", "f0"] }, act: [reveal("21040"), answer("threat")], expect: [resourcesOn("21045", 1)] },
  { line: "21046:A:1", name: "+1 Threat for each resource", layout: { staging: [{ code: "21046", resources: 2 }] }, act: [], expect: stagingThreat(3) },
  { line: "21046:A:2", name: "in the staging area a location explored places 1 resource on it", layout: { ...G, stage: "21077", side: "B", active: "place", staging: ["21046"], deck: ["f0", "f0"] }, act: quest("success"), expect: resourcesOn("21046", 1) },
  { line: "21046:A:3", name: "Travel: each of two players raises threat by the resources here", layout: { seats: 2, phase: "Travel", threat: [30, 30], staging: [{ code: "21046", resources: 2 }] }, act: travel("21046"), expect: [threat(33, 0), threat(33, 1), zone("21046", "activeLocation")] },
  { line: "21048:A:1", name: "raises each player's threat by the active location's Threat and with an active location does not gain surge", layout: { seats: 2, threat: [30, 30], active: "place", deck: ["21048", "f0"] }, act: reveal("21048"), expect: [threat(32, 0), threat(32, 1), zone("f0", "encounterDeck")] },
  { line: "21048:A:1", name: "with no active location it raises nothing and gains surge", layout: { threat: [30, 30], deck: ["21048", "f0"] }, act: reveal("21048"), expect: [threat(30, 0), zone("f0", "staging")] },
  { line: "21048:A:2", name: "shadow: the attacking enemy gets +1 Attack when the defender raised no threat this round", layout: { deck: ["f0"] }, act: attack("f0", { shadow: "21048", undefended: true }), expect: [damageOn("dh1", 2)] },
  { line: "21049:A:1", name: "other locations in the staging area take no progress; Side Street itself can", layout: { staging: ["21049", "place"] }, act: [], expect: [stat("place", "noProgressPlaced", 1), stat("21049", "noProgressPlaced", 0)] },
  { line: "21049:A:2", name: "Travel: the discard pile is shuffled in and the first location discarded is added to the staging area", layout: { phase: "Travel", staging: ["21049"], deck: ["f0"], discard: ["place"] }, act: travel("21049"), expect: [zone("place", "staging"), zone("f0", "encounterDeck")] },
  { line: "21050:A:1", name: "enemies in the staging area cannot take damage; an engaged enemy can", layout: { staging: ["21050", "f0"], engaged: ["f3"] }, act: [], expect: [flag("f0", "cannotTakeDamage", true), flag("f3", "cannotTakeDamage", false)] },
  { line: "21050:A:2", name: "Travel: each of two players discards the top card; an enemy discarded is put into play engaged with that player, a treachery stays discarded", layout: { seats: 2, phase: "Travel", staging: ["21050"], deck: ["f0", "treachery"] }, act: travel("21050"), expect: [zone("f0", "engaged"), zone("treachery", "encounterDiscard")] },
  { line: "21051:A:1", name: "When Revealed: resolves the Travel of the active location (Hillside Manor discards 1 card) without moving", layout: { active: "21037", hand: ["filler", "filler"] }, act: reveal("21051"), expect: [handCount(1), zone("21037", "activeLocation")] },
  { line: "21051:A:1", name: "with no active location it discards until a location is discarded and adds that location to the staging area", layout: { deck: ["21051", "f0", "place", "f3"] }, act: reveal("21051"), expect: [zone("place", "staging"), zone("f0", "encounterDiscard"), zone("f3", "encounterDeck")] },
  { line: "21051:A:2", name: "shadow: when the attack destroys a character the Travel of the active location resolves", layout: { active: "21037", hand: ["filler", "filler"], play: [{ code: "ally", damage: 1 }], deck: ["f0"] }, act: [attack("21041", { shadow: "21051" }), defend("ally")], expect: [zone("ally", "discard"), handCount(1)] },
  { line: "21052:A:1", name: "each location in the staging area gets +1 Threat", layout: { staging: ["21052", "place"] }, act: [], expect: stagingThreat(3) },
  { line: "21052:A:2", name: "becoming the current quest: the first player discards to an enemy and puts it into play engaged (two players: only the first player)", layout: { seats: 2, deck: ["place", "f0", "f3"], staging: ["21052"] }, act: announce("becameCurrentQuest", "21052"), expect: [zone("f0", "engaged"), zone("place", "encounterDiscard"), zone("f3", "encounterDeck")] },
  { line: "21037:A:2", name: "Travel: each player discards 1 random card from hand, a player with an empty hand discards none", layout: { seats: 2, phase: "Travel", staging: ["21037"], hand: [{ code: "filler", seat: 0 }, { code: "filler", seat: 0 }] }, act: travel("21037"), expect: [handCount(1, 0), handCount(0, 1)] },
  { line: "21047:A:3", name: "Travel: one of the top 5 cards is put facedown under Seedy Tavern", layout: { phase: "Travel", staging: ["21047"], deck: ["f0", "f3", "f0", "f3", "f0", "f3"] }, act: travel("21047"), expect: [count("f0", "under", 1), deckCount(5)] },
  { line: "21044:A:1", name: "an ally of printed cost 1 cannot be discarded, so the threat is raised with no choice", layout: { threat: [30, 30], engaged: ["21044"], play: ["ally"] }, act: announce("engaged", "21044"), expect: [zone("ally", "play"), threat(32, 0)] },
  { line: "21035:A:1", name: "entering play with the damage token, a player at the lowered elimination level (49) is eliminated at once", layout: { seats: 2, threat: [49, 20], stage: "21078", side: "A", setAside: ["21035"], deck: ["f0"] }, act: resolve("21078", "whenRevealed"), expect: [zone("dh1", "discard"), zone("dh3", "heroes")] },
  { line: "21047:A:2", name: "when Seedy Tavern is explored each facedown card under it is revealed", layout: { ...G, stage: "21077", side: "B", active: { code: "21047", progress: 3 }, under: [{ code: "f3", to: "21047" }], deck: ["f0", "f0", "f0"] }, act: quest("success"), expect: [zone("f3", "staging")] },
  { line: "21034:A:2", name: "a hero destroyed by an undefended attack is a destroyed character too", layout: { staging: ["21034"] }, act: attack("21030", { undefended: true }), expect: [zone("dh1", "discard"), damageOn("21034", 1)] },
  { line: "21040:A:2", name: "shadow: the attacking enemy gets +1 Attack", layout: { deck: ["f0"] }, act: attack("f0", { shadow: "21040", undefended: true }), expect: [damageOn("dh1", 2)] },
  { line: "21036:A:2", name: "the enemy that guards it gets +1 Threat, +1 Attack and +1 Defense", layout: { deck: ["21036", "f3", "f0"] }, act: reveal("21036"), expect: [stat("f3", "threat", 4), stat("f3", "attack", 2), stat("f3", "defense", 2), zone("21036", "staging")] },
  { line: "21077:A:1", name: "Setup: with two players each searches a different location, the first one must be Side Street, and the encounter deck is shuffled", layout: { stages: STAGES, stage: "21077", side: "A", seats: 2, deck: ["f0", "place", "21049", "f3"] }, act: [resolve("21077", "setup")], expect: [zone("21049", "staging"), zone("place", "staging"), count("f0", "encounterDeck", 1)] },
  { line: "21077:A:1", name: "Setup: one player takes Side Street only", layout: { stages: STAGES, stage: "21077", side: "A", deck: ["f0", "place", "21049", "f3"] }, act: [resolve("21077", "setup")], expect: [zone("21049", "staging"), zone("place", "encounterDeck")] },
  { line: "21040:A:1", name: "threat option: X is the active location's Threat as it is (City Forum 1 + 2 resources = 3)", layout: { threat: [30, 30], active: { code: "21046", resources: 2 }, deck: ["f0"] }, act: [reveal("21040"), answer("threat")], expect: [threat(33, 0)] },
  { line: "21048:A:1", name: "X is the active location's Threat as it is (City Forum 1 + 2 resources = 3)", layout: { threat: [30, 30], active: { code: "21046", resources: 2 }, deck: ["21048", "f0"] }, act: reveal("21048"), expect: [threat(33, 0)] },
  { line: "21036:A:3", name: "free of encounters (its guard defeated or none): it goes to the victory display and 1 resource is placed on the main quest", layout: { ...G, stage: "21077", side: "B", staging: ["21036"], deck: ["f0", "f0"] }, act: endPhase, expect: [zone("21036", "victory"), resourcesOn("21077", 1)] },
  { line: "21032:A:2", name: "a shadow card with a shadow effect stays faceup on him past the end of the combat phase", layout: { deck: ["f0"] }, act: [attack("21032", { shadow: "21040", undefended: true }), endPhase], expect: [zone("21040", "shadow")] },
  { line: "21032:A:3", name: "when he attacks again, the held shadow card resolves too (Backstabber's shadow: threat +1 in each of the two rounds, +1 refresh each)", layout: { threat: [30, 30], deck: ["f0", "f0", "f0", "f0", "f0", "f0", "f0", "f0"] }, act: [attack("21032", { shadow: "21044", undefended: true }), endRound, endRound], expect: [threat(34, 0)] },
  // Leader of the Cult.
  { line: "21079:B:1", name: "the Cultist takes at most X damage each round, X the printed quest points of the active location (Side Street 3); another enemy has no cap", layout: { ...G, stage: "21079", side: "B", active: "21049", staging: ["21030", "f0"] }, act: [], expect: [stat("21030", "damageCap", 3), stat("f0", "damageCap", 0)] },
  { line: "21079:B:1", name: "with no active location the Cultist cannot take damage", layout: { ...G, stage: "21079", side: "B", staging: ["21030"] }, act: [], expect: [flag("21030", "cannotTakeDamage", true)] },
  { line: "21079:B:1", name: "a Cultist engaged with a player is capped too (Catacombs 4)", layout: { ...G, stage: "21079", side: "B", active: "21050", engaged: ["21031"] }, act: [], expect: [stat("21031", "damageCap", 4)] },
  { line: "21079:A:1", name: "When Revealed: one random Cultist joins the staging area, and with two players one enemy of the shuffled discard pile", layout: { ...G, seats: 2, stage: "21079", side: "A", setAside: ["21030"], discard: ["place", "f3"], deck: [] }, act: resolve("21079", "whenRevealed"), expect: [zone("21030", "staging"), count("f3", "staging", 1)] },
  { line: "21079:A:1", name: "one player: no enemy is discarded from the deck, only the Cultist is added", layout: { ...G, stage: "21079", side: "A", setAside: ["21030"], discard: ["f3"], deck: ["f0"] }, act: resolve("21079", "whenRevealed"), expect: [zone("21030", "staging"), count("f3", "staging", 0), count("f0", "staging", 0)] },
  { line: "21078:A:1", name: "When Revealed: one random Plot objective is added to the staging area and one encounter card is revealed for each of two players", layout: { ...G, seats: 2, stage: "21078", side: "A", setAside: ["21033"], deck: ["f3", "f3", "f0"] }, act: resolve("21078", "whenRevealed"), expect: [zone("21033", "staging"), count("f3", "staging", 2)] },
  // Plot objectives.
  { line: "21033:A:1", name: "Add +1 to the total Threat in the staging area for each resource here", layout: { staging: [{ code: "21033", resources: 3 }] }, act: [], expect: stagingThreat(3) },
  { line: "21033:A:2", name: "the active location explored: the top X cards (X its Threat 2) of the deck go to the discard, 1 resource for each event of them", layout: { ...G, stage: "21077", side: "B", active: "place", staging: ["21033"], deckOf: ["event", "ally", "event"] }, act: quest("success"), expect: [resourcesOn("21033", 1), handCount(0)] },
  { line: "21033:A:2", name: "X is the explored location's Threat as it stood in play (City Forum 1 + 2 resources = 3), not its Threat once it has left play", layout: { ...G, stage: "21077", side: "B", active: { code: "21046", resources: 2, progress: 4 }, staging: ["21033"], deckOf: ["event", "ally", "event", "ally"] }, act: quest("success"), expect: [resourcesOn("21033", 2), count("event", "discard", 2), count("ally", "discard", 1)] },
  { line: "21033:A:2", name: "then: a deck with fewer than X cards stops the discard short and no resource is placed (rr.then)", layout: { ...G, stage: "21077", side: "B", active: "place", staging: ["21033"], deckOf: ["event"] }, act: quest("success"), expect: [count("event", "discard", 1), resourcesOn("21033", 0)] },
  { line: "21033:A:2", name: "two players: each deck loses X cards and the events of both count together", layout: { ...G, seats: 2, stage: "21077", side: "B", active: "place", staging: ["21033"], deckOf: ["event", "event", { code: "event", seat: 1 }, { code: "event", seat: 1 }] }, act: quest("success"), expect: [resourcesOn("21033", 4)] },
  { line: "21034:A:1", name: "each non-unique enemy gets +1 Attack, and a unique enemy does not", layout: { staging: ["21034", "f0", "21030"] }, act: [], expect: [stat("f0", "attack", 2), stat("21030", "attack", 6)] },
  { line: "21034:A:2", name: "an attack that destroys a defending ally places 1 damage token", layout: { staging: ["21034"], play: [{ code: "ally", damage: 1 }], deck: ["f0"] }, act: [attack("f0"), defend("ally")], expect: [zone("ally", "discard"), damageOn("21034", 1)] },
  { line: "21034:A:2", name: "the 5th token loses the game for one player (X is players plus 4)", layout: { staging: [{ code: "21034", damage: 4 }], play: [{ code: "ally", damage: 1 }], deck: ["f0"] }, act: [attack("f0"), defend("ally")], expect: [damageOn("21034", 5), lost] },
  { line: "21034:A:2", name: "the loss names Submit or Die as the cause, not the destroyed character", layout: { staging: [{ code: "21034", damage: 4 }], play: [{ code: "ally", damage: 1 }], deck: ["f0"] }, act: [attack("f0"), defend("ally")], expect: lostBecause("Submit or Die: the players lost as many characters to enemy attacks as the number of players plus 4") },
  { line: "21034:A:2", name: "with two players the 5th token does not lose the game (6 needed)", layout: { seats: 2, staging: [{ code: "21034", damage: 4 }], play: [{ code: "ally", damage: 1 }], deck: ["f0"] }, act: [attack("f0"), defend("ally")], expect: [damageOn("21034", 5), notLost] },
  { line: "21035:A:1", name: "enters play with 1 damage token", layout: { ...G, stage: "21078", side: "A", setAside: ["21035"], deck: ["f0"] }, act: resolve("21078", "whenRevealed"), expect: [damageOn("21035", 1)] },
  { line: "21035:A:3", name: "at the end of the round 1 damage token is placed", layout: { staging: [{ code: "21035", damage: 1 }], deck: ["f0", "f0", "f0"] }, act: endRound, expect: [damageOn("21035", 2)] },
  { line: "21035:A:3", name: "a player whose threat reaches the lowered elimination level is eliminated at once", layout: { staging: [{ code: "21035", damage: 1 }], threat: [47, 20], seats: 2, deck: ["f0", "f0", "f0"] }, act: endRound, expect: [zone("dh1", "discard"), zone("dh3", "heroes"), notLost] },
];
cardSpecs(SID, rows);

// False cases: a row that holds with the line's records and also without them (the condition is false, so the record does nothing), so it is not a card-spec row.
const holdingRows: Row[] = [
  { line: "21039:A:1", name: "with no ally in play it is discarded and nothing else happens", layout: { deck: ["21039", "f0"] }, act: reveal("21039"), expect: [zone("21039", "encounterDiscard")] },
  { line: "21046:A:3", name: "Travel with no resource here raises no threat and the location becomes the active location", layout: { phase: "Travel", threat: [30, 30], staging: ["21046"] }, act: travel("21046"), expect: [threat(31, 0), zone("21046", "activeLocation")] },
  { line: "21052:A:2", name: "with no enemy in the deck the whole deck is discarded and nothing is put into play", layout: { staging: ["21052"], deck: ["place", "treachery"] }, act: announce("becameCurrentQuest", "21052"), expect: [deckCount(0), zone("place", "encounterDiscard"), zone("treachery", "encounterDiscard")] },
  { line: "21051:A:1", name: "an active location with no Travel text: nothing happens and it stays the active location", layout: { active: "place", hand: ["filler", "filler"], deck: ["21051", "f0"] }, act: reveal("21051"), expect: [handCount(2), zone("place", "activeLocation"), zone("f0", "encounterDeck")] },
  { line: "21078:B:2", name: "the 4th resource (one player) placed by the stage's own Forced effect lets the stage be defeated at once", layout: { ...G, stage: "21078", side: "B", timeCounters: 3, active: "place", deck: ["f0", "f0", "f0"] }, act: quest("success"), expect: zone("21079", "questStage") },
  { line: "21078:B:2", name: "two players: the 5th resource lets the stage be defeated, the 4th does not", layout: { ...G, seats: 2, stage: "21078", side: "B", timeCounters: 4, active: "place", deck: ["f0", "f0", "f0"] }, act: quest("success"), expect: zone("21079", "questStage") },
  { line: "21034:A:2", name: "an attack that destroys no character places no token", layout: { staging: ["21034"], deck: ["f0"] }, act: attack("f0", { undefended: true }), expect: [damageOn("dh1", 2), damageOn("21034", 0)] },
];
for (const row of holdingRows) it(`${row.line} ${row.name ?? ""}`, () => expect(rowProblems(SID, row, EFFECTS)).toEqual([]));

// The players' attack on its real moment: the combat phase opens after the row's action, the enemies attack (undefended), and both heroes of the first seat then declare an attack on `target`.
function playersAttack(effects: readonly Effect[], layout: Layout, act: Parameters<typeof playedLayout>[2], target: string): ScenarioState {
  const done = playedLayout(SID, layout, act, effects);
  const resumed = done.run.state.window ? done.run : { ...done.run, state: { ...done.run.state, ...opening("Combat") } };
  const atAttack = fight(done.table, resumed, (state) => state.window?.kind === "playerAttack" || state.lost === true);
  expect(atAttack.state.window?.kind, "the players' attack window opens").toBe("playerAttack");
  const declared = send(atAttack, { type: "DeclareAttackers", enemyId: idOf(atAttack.state, target), attackerIds: [...(atAttack.state.seats[0]?.heroes ?? [])] }, done.table.ctx);
  return fight(done.table, declared, (state) => state.phase !== "Combat" || state.lost === true || state.stageCleared === true).state;
}
const damageOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;

describe("21042 Overwhelmed", () => {
  lineSpec("21042:A:2", "an enemy engaged with the first player takes no damage from the players' attack this round", (effects) => {
    const state = playersAttack(effects, { phase: "Combat", engaged: ["f3"], deck: ["f0"] }, reveal("21042"), "f3");
    expect(damageOf(state, "f3")).toBe(0);
  });
  lineSpec("21042:A:3", "shadow, second option: the attacking enemy takes no damage from the players' attack this round", (effects) => {
    const state = playersAttack(effects, { deck: ["f0"] }, [attack("f3", { shadow: "21042", undefended: true }), answer("damage")], "f3");
    expect(damageOf(state, "f3")).toBe(0);
  });
});

describe("21079 Leader of the Cult", () => {
  const STAGE = { stages: STAGES, stage: "21079", side: "B", active: "21049" } as const;
  lineSpec("21079:B:2", "when the Cultist enemy is defeated the players win", (effects) => {
    const state = playersAttack(effects, { ...STAGE, phase: "Combat", engaged: [{ code: NUMENOREAN, damage: 8 }], deck: ["f0"] }, [], NUMENOREAN);
    expect(state.stageCleared).toBe(true);
  });
});

describe("21041 Servant of Sauron", () => {
  lineSpec("21041:A:3", "limit once per phase: a second raise of the engaged player's threat in the phase starts no second attack", (effects) => {
    const first = playedLayout(SID, { threat: [30, 30], active: "place", engaged: ["21041"], deck: ["21040", "21040", "f0"] }, [reveal("21040"), answer("threat")], effects);
    expect(first.run.state.window?.kind, "the first raise starts the attack").toBe("defense");
    const fought = fight(first.table, first.run, (state) => state.window?.kind !== "defense" && state.pendingAttack == null);
    const damage = damageOf(fought.state, "dh1");
    const steps: never[] = [];
    const second = revealFromTop(fought.state, first.table.ctx, "21040", steps);
    const done = finish({ state: second.state, steps }, first.table.ctx, () => "threat");
    expect(done.state.window?.kind).not.toBe("defense");
    expect(damageOf(done.state, "dh1")).toBe(damage);
    expect(done.state.seats[0]?.threat).toBe((fought.state.seats[0]?.threat ?? 0) + 2);
  });
});

// False case of 21042:A:2: an enemy engaged with a player other than the first player takes the damage.
it("21042:A:2 an enemy engaged with the other player takes the players' damage", () => {
  const state = playersAttack(EFFECTS, { seats: 2, firstPlayer: 1, phase: "Combat", engaged: [{ code: "f3", seat: 0 }], deck: ["f0"] }, reveal("21042"), "f3");
  expect(damageOf(state, "f3")).toBeGreaterThan(0);
});

// An ally from the catalog (not in the scenario's cards) joins the table as `extra`.
describe("21039 Secret Cultist and 21044 Rhûn Backstabber with an ally of the catalog", () => {
  const KNIGHT = "06084"; // Knight of Minas Tirith: Attack 3, printed cost 3
  lineSpec("21039:A:1", "attaches to the ally with the highest Attack (3), not the first one", (effects) => {
    const made = tableFromLayout(SID, { play: ["ally", KNIGHT], staging: ["21039"] }, { effects, extra: [KNIGHT] });
    const done = resolveRecords(made.state, made.ctx, "21039", "whenRevealed");
    expect(idsOf(done.state, `${KNIGHT}~enemy`)).toHaveLength(1);
    expect(zoneOf(done.state, "ally")).toBe("play");
  });
  const engagedBackstabber = (effects: readonly Effect[], option: string): ScenarioState => {
    const made = tableFromLayout(SID, { threat: [30, 30], engaged: ["21044"], play: [KNIGHT] }, { effects, extra: [KNIGHT] });
    return resolveRecords(made.state, made.ctx, "21044", "forced", undefined, () => option).state;
  };
  lineSpec("21044:A:1", "discard option: an ally of printed cost 3 is discarded and the threat stays", (effects) => {
    const state = engagedBackstabber(effects, "discard");
    expect(zoneOf(state, KNIGHT)).toBe("discard");
    expect(state.seats[0]?.threat).toBe(30);
  });
  lineSpec("21044:A:1", "threat option: the threat is raised by 2 and the ally stays", (effects) => {
    const state = engagedBackstabber(effects, "threat");
    expect(zoneOf(state, KNIGHT)).toBe("play");
    expect(state.seats[0]?.threat).toBe(32);
  });
});

describe("21030 Priest of Sauron", () => {
  lineSpec("21030:A:2", "the first player's optional engagement offers an enemy of lower cost but not Priest of Sauron", (effects) => {
    const made = tableFromLayout(SID, { phase: "Encounter", threat: [50, 50], staging: ["21030", "21044"] }, { effects });
    const targets = legalTargets(opened(made).state, { type: "Engage" }, made.ctx);
    expect(targets).toContain(idOf(made.state, "21044"));
    expect(targets).not.toContain(idOf(made.state, "21030"));
  });
});

describe("21048 Darkness in the East", () => {
  // The Setup of stage 1A leaves the table noting each raised threat; a Messenger from Mordor raises the threat of the first player first (the quest phase of the round), then an engaged enemy attacks with Darkness in the East dealt as its shadow card.
  const attacked = (effects: readonly Effect[], raise: boolean): ScenarioState => {
    const build = (layout: Layout) => tableFromLayout(SID, layout, { effects });
    const tweak = (state: ScenarioState, made: ReturnType<typeof build>): ScenarioState => {
      const set = resolveRecords(state, made.ctx, "21077", "setup").state;
      const raised = raise ? resolveRecords(set, made.ctx, "21040", "whenRevealed", undefined, () => "threat").state : set;
      return { ...raised, ...opening("Encounter") };
    };
    return fightEnemy(build, "21048", "f3", { stages: STAGES, stage: "21077", side: "A", phase: "Encounter", active: "place", staging: ["21040"], threat: [30, 30], deck: ["21048", "21049"] }, { undefended: true, tweak }).run.state;
  };
  lineSpec("21048:A:2", "shadow: +2 Attack instead if you raised your threat this round (f3: 1 + 2 on the undefended hero)", (effects) => {
    expect(damageOf(attacked(effects, true), "dh1")).toBe(3);
  });
  it("21048:A:2 shadow: +1 Attack with no raise this round (f3: 1 + 1)", () => {
    expect(damageOf(attacked(EFFECTS, false), "dh1")).toBe(2);
  });
});

describe("21031 The Governor and 21040 Messenger from Mordor", () => {
  const defending = (effects: readonly Effect[], layout: Layout, act: Parameters<typeof playedLayout>[2]): number | undefined => {
    const window = playedLayout(SID, layout, act, effects, true).run.state.window;
    return window?.kind === "defense" ? window.seat : undefined;
  };
  lineSpec("21031:A:2", "a Governor in the staging area engages the first player (seat 2) and the attack is made against him", (effects) => {
    expect(defending(effects, { seats: 2, firstPlayer: 1, staging: ["21031"], deck: ["place", "f0", "f0"] }, reveal("place"))).toBe(1);
  });
  lineSpec("21031:A:2", "a Governor engaged with another player moves to the first player and attacks him", (effects) => {
    expect(defending(effects, { seats: 2, firstPlayer: 1, engaged: [{ code: "21031", seat: 0 }], deck: ["place", "f0", "f0"] }, reveal("place"))).toBe(1);
  });
  lineSpec("21040:A:1", "attack option: the first player (seat 2) is attacked", (effects) => {
    expect(defending(effects, { seats: 2, firstPlayer: 1, threat: [30, 30], active: "place", deck: ["f0"] }, [reveal("21040"), answer("attack")])).toBe(1);
  });
});

describe("21043 Shadow of Fear", () => {
  /** The side quest in the staging area is defeated on its real moment: the round ends, the first player makes it the current quest, the quest (two heroes of willpower 2) puts its progress on it and its Response is used. */
  function defeated(effects: readonly Effect[], layout: Layout): ScenarioState {
    const ended = playedLayout(SID, { ...G, stage: "21077", side: "B", staging: [{ code: "21043", progress: 2 }], deck: ["f0", "f0", "f0", "f0", "f0", "f0"], ...layout }, endRound, effects);
    const asked = drive(ended.table, ended.run, (state) => state.window?.kind === "choose" && state.phase === "Quest");
    expect(asked.state.window?.kind, "the first player is asked for the current quest").toBe("choose");
    let run = send(asked, { type: "Choose", optionId: idOf(asked.state, "21043") }, ended.table.ctx);
    for (let seat = 0; seat < (layout.seats ?? 1); seat += 1) {
      run = send(run, { type: "Commit", cardIds: [...(run.state.seats[run.state.activeSeat]?.heroes ?? [])] }, ended.table.ctx);
      run = send(run, { type: "Pass" }, ended.table.ctx);
    }
    const offered = (state: ScenarioState): boolean => legalIntents(state, ended.table.ctx).some((intent) => intent.type === "Trigger" && intent.cardId === idOf(state, "21043"));
    const stopped = drive(ended.table, run, (state) => offered(state) || state.phase !== "Quest");
    expect(offered(stopped.state), "the Response is offered").toBe(true);
    const trigger = legalIntents(stopped.state, ended.table.ctx).find((intent) => intent.type === "Trigger" && intent.cardId === idOf(stopped.state, "21043"));
    return drive(ended.table, send(stopped, trigger as never, ended.table.ctx), (state) => state.phase !== "Quest").state;
  }
  lineSpec("21043:A:3", "defeated: each of two players lowers his threat by 3", (effects) => {
    const state = defeated(effects, { seats: 2, threat: [30, 35] });
    expect(zoneOf(state, "21043")).toBe("victory");
    expect(state.seats[0]?.threat).toBe(30 + 1 - 3);
    expect(state.seats[1]?.threat).toBe(35 + 1 - 3);
  });
});
