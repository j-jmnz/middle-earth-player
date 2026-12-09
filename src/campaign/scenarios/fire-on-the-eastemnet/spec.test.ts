// Rules: alep.steeds, alep.wild-steeds, alep.capturing-steeds, rr.forced, rr.shadow-effects, rr.travel, rr.setup, rr.first-player, rr.engaged, rr.attacks-outside-the-combat-phase, rr.surge, rr.modifiers, faq.progress-without-advancing (data/rules/entries.json); ledger lines of Fire on the Eastemnet (data/printed/oaths-of-the-rohirrim.json).
import { CAPTURED, OBJECTIVES, WILD, held } from "../../../../test/scenarios/fire-on-the-eastemnet/steeds-kit.ts";
import { answer, attack, cardSpecs, count, damageOn, endPhase, endRound, lostBecause, resolve, reveal, stat, threat, travel, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for Fire on the Eastemnet (oaths-of-the-rohirrim part 5): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28; seat 1's hero is dh3. `f3` and `f0` attack for 1. A steed is a table modifier of Wild Steeds (302052): `held` gives a card its steeds as a
// Setup or an earlier move left them (a card that prints Steeds X is also marked as having placed them, or the sweep adds its own). What a row cannot hold (a steed received from another move, the order of the Forced effects, a second player, an attack that destroys two characters, a verdict) is a test
// titled with its line id in lines.test.ts and steeds.test.ts.
const steeds = (code: string, value: number) => stat(code, "steeds", value);

const ROWS: readonly Row[] = [
  // 302052 Wild Steeds and 302053 Captured Steeds.
  { line: "302052:A:1", name: "Forced: after an enemy enters play, a steed moves from Wild Steeds to it", layout: { stage: "302069", staging: OBJECTIVES, modified: [held(WILD, 5)], deck: ["f0", "f0"] }, act: reveal("302057"), expect: [steeds("302057", 1), steeds(WILD, 4)] },
  { line: "302052:A:2", name: "At the end of the round with no steeds on Wild Steeds the players lose", layout: { stage: "302069", staging: OBJECTIVES }, act: endRound, expect: lostBecause("No steeds ran free") },

  // 302054 Morgahk.
  { line: "302054:A:2", name: "Forced: at the beginning of the quest phase Morgahk attacks the first player at once, from the staging area", layout: { stage: "302069", phase: "Planning", staging: [...OBJECTIVES, "302054"], modified: [held(WILD, 5)] }, act: [endPhase, endPhase], expect: zone("dh1", "discard") },
  { line: "302054:A:3", name: "Forced: after Morgahk attacks and destroys a character each enemy in the staging area captures its steeds", layout: { stage: "302069", staging: [...OBJECTIVES, "302057"], modified: [held("302057", 2)] }, act: attack("302054", { undefended: true }), expect: [steeds("302057", 0), steeds(CAPTURED, 2)] },

  // 302056 White Mountain Beastmaster, 302057 Orc Lookout, 302058 Orcish Wrangler.
  { line: "302056:A:1", name: "Forced: after it engages you, either it makes an immediate attack or it captures its steeds", layout: { stage: "302069", phase: "Travel", staging: [...OBJECTIVES, "302060"], discard: ["302056"], modified: [held(WILD, 5)] }, act: [travel("302060"), answer("302052"), answer("capture")], expect: [zone("302056", "engaged"), steeds("302056", 1), steeds(WILD, 3), steeds(CAPTURED, 1)] },
  { line: "302056:A:2", name: "Shadow: either the attacking enemy makes an additional attack or it captures its steeds", layout: { stage: "302069", staging: OBJECTIVES, engaged: ["f3"], modified: [held("f3", 2)] }, act: [attack("f3", { shadow: "302056", undefended: true }), answer("capture")], expect: [steeds("f3", 0), steeds(CAPTURED, 2), damageOn("dh1", 1)] },
  { line: "302057:A:1", name: "Forced: at the end of the combat phase Orc Lookout captures its steeds", layout: { stage: "302069", phase: "Combat", staging: [...OBJECTIVES, "302057"], modified: [held("302057", 2)] }, act: endPhase, expect: [steeds("302057", 0), steeds(CAPTURED, 2)] },
  { line: "302057:A:2", name: "Shadow: either the attacking enemy cannot take damage this round or it captures its steeds", layout: { stage: "302069", staging: OBJECTIVES, engaged: ["f3"], modified: [held("f3", 2)] }, act: [attack("f3", { shadow: "302057", undefended: true }), answer("capture")], expect: [steeds("f3", 0), steeds(CAPTURED, 2)] },
  { line: "302058:A:2", name: "Forced: when Orcish Wrangler attacks a steed moves from the active location to it", layout: { stage: "302069", staging: OBJECTIVES, active: "302062" }, act: attack("302058", { undefended: true }), expect: [steeds("302058", 1), steeds("302062", 3)] },
  { line: "302058:A:3", name: "Shadow: with more steeds on Wild Steeds than on Captured Steeds the attacking enemy captures its steeds", layout: { stage: "302069", staging: OBJECTIVES, engaged: ["f3"], modified: [held(WILD, 3), held("f3", 2)] }, act: attack("f3", { shadow: "302058", undefended: true }), expect: [steeds("f3", 1), steeds(CAPTURED, 2), steeds(WILD, 2)] },

  // 302059 Open Meadows, 302060 Entwash Crossings.
  { line: "302059:A:2", name: "Forced: at the end of the combat phase the topmost enemy of the encounter discard pile is added to the staging area", layout: { stage: "302069", phase: "Combat", staging: [...OBJECTIVES, "302059"], discard: ["f3", "f0"], modified: [held(WILD, 3)] }, act: endPhase, expect: [zone("f0", "staging"), zone("f3", "encounterDiscard")] },
  { line: "302060:A:2", name: "Travel: an enemy of the encounter discard pile is put into play engaged with the first player", layout: { stage: "302069", phase: "Travel", staging: [...OBJECTIVES, "302060"], discard: ["f3"] }, act: travel("302060"), expect: zone("f3", "engaged") },

  // 302062 Pillaged Stables, 302063 Hidden Orc Camp.
  { line: "302062:A:2", name: "Forced: at the end of the round a steed moves from Pillaged Stables to Captured Steeds", layout: { stage: "302069", staging: OBJECTIVES, active: "302062", modified: [held(WILD, 3)] }, act: [endRound, answer("capture")], expect: [steeds("302062", 3), steeds(CAPTURED, 1)] },
  { line: "302063:A:2", name: "Hidden Orc Camp gets +1 Threat for each steed on it", layout: { stage: "302069", staging: [...OBJECTIVES, "302063"], modified: [held("302063", 2, true)] }, act: [], expect: stat("302063", "threat", 4) },
  { line: "302063:A:3", name: "Forced: at the end of the combat phase a steed moves from a non-Camp location to Hidden Orc Camp", layout: { stage: "302069", phase: "Combat", staging: [...OBJECTIVES, "302063", "302061"], modified: [held("302063", 0, true), held("302061", 2, true)] }, act: endPhase, expect: [steeds("302061", 1), steeds("302063", 1)] },

  // 302064 Panicked Horses, 302067 Expanded Search.
  { line: "302064:A:1", name: "When Revealed: a steed moves from Wild Steeds to each enemy in play", layout: { stage: "302069", staging: [...OBJECTIVES, "302057"], engaged: ["f3"], modified: [held(WILD, 5)] }, act: resolve("302064", "whenRevealed"), expect: [steeds("302057", 1), steeds("f3", 1), steeds(WILD, 3)] },
  { line: "302064:A:2", name: "Shadow: the attacking enemy gets +1 Attack", layout: { stage: "302069", staging: OBJECTIVES, engaged: ["f3"] }, act: attack("f3", { shadow: "302064", undefended: true }), expect: damageOn("dh1", 2) },

  // 300044 Orcish Horse-butcher, an Orc-host enemy this scenario deals (its record is the Horse Lord's Ire's).
  { line: "300044:A:1", name: "Forced: when Orcish Horse-butcher deals damage to a character you discard an attachment of it", layout: { stage: "302069", staging: OBJECTIVES, engaged: ["300044"], attached: [{ code: "attachment", to: "dh1" }] }, act: [attack("300044", { undefended: true }), answer("discard")], expect: [count("attachment", "discard", 1), threat(28)] },
  { line: "300044:A:1", name: "Forced: or you raise your threat by 1", layout: { stage: "302069", staging: OBJECTIVES, engaged: ["300044"], attached: [{ code: "attachment", to: "dh1" }] }, act: [attack("300044", { undefended: true }), answer("raiseThreat")], expect: [count("attachment", "discard", 0), threat(29)] },

  // 302068 to 302070, the quest cards.
  { line: "302068:A:1", name: "Setup: 1 plus 3 Per Player steeds are placed on Wild Steeds, each player searches for a different enemy and the deck is shuffled", layout: { stage: "302068", side: "A", staging: OBJECTIVES, deck: ["f3", "f0"] }, act: resolve("302068", "setup"), expect: [zone("f3", "staging"), steeds(WILD, 3), steeds("f3", 1)] },
  { line: "302068:B:2", name: "Forced: at the end of the round 1 Per Player steeds move from this stage to Captured Steeds", layout: { stage: "302068", staging: OBJECTIVES, modified: [held(WILD, 3)] }, act: endRound, expect: [steeds("302068", 2), steeds(CAPTURED, 1)] },
  { line: "302069:A:1", name: "When Revealed: the discard pile is shuffled into the deck and Orc Battalion is added to the staging area", layout: { stage: "302069", side: "A", staging: OBJECTIVES, setAside: ["300041"], discard: ["f3"] }, act: resolve("302069", "whenRevealed"), expect: zone("300041", "staging") },
  { line: "302069:B:2", name: "Forced: at the end of the round with enemies in play 1 Per Player steeds move from this stage to Captured Steeds", layout: { stage: "302069", staging: [...OBJECTIVES, "f3"], modified: [held(WILD, 3)] }, act: endRound, expect: [steeds("302069", 2), steeds(CAPTURED, 1)] },
  { line: "302070:A:1", name: "When Revealed: Shores of Anduin and Morgahk are added to the staging area", layout: { stage: "302070", side: "A", staging: OBJECTIVES, setAside: ["302055", "302054"] }, act: resolve("302070", "whenRevealed"), expect: [zone("302055", "staging"), zone("302054", "staging")] },
  { line: "302070:B:2", name: "Forced: at the end of the round each engaged enemy returns to the staging area and, with more steeds on Wild Steeds, each enemy there captures its steeds", layout: { stage: "302070", staging: [...OBJECTIVES, "302054"], engaged: ["f3"], modified: [held(WILD, 4), held("f3", 2)] }, act: endRound, expect: [zone("f3", "staging"), steeds("f3", 1), steeds(CAPTURED, 2)] },
];

cardSpecs("fire-on-the-eastemnet", ROWS);
