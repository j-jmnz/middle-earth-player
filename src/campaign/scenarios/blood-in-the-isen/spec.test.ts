// Rules: rr.forced, rr.shadow-effects, rr.objective-cards, rr.engaged, rr.cannot, rr.damage, rr.attachment-cards (data/rules/entries.json); ledger lines of Blood in the Isen (data/printed/oaths-of-the-rohirrim.json).
import { announce, answer, attack, cardSpecs, count, damageOn, defend, flag, handCount, resolve, resourcesOn, reveal, stat, threat, travel, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for Blood in the Isen (oaths-of-the-rohirrim part 9): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// The stand-in heroes dh1 and dh2 belong to the first seat, dh3 to the second; every seat starts at threat 28; `ally` costs 1, `attachment` 0, `f0` and `f3` are plain enemies of Threat 0 and 3 (Attack 1). The stages 306207 to 306209 are `stage`; a layout with `side: "B"` shows the side B of the stage.
// What a row cannot hold (a second use, a choice of the first player, a duration, the order of two effects, a false case, a flipped objective, two players) is a test titled with its line id in the files beside this one: fords.test.ts, grimrede.test.ts, setup.test.ts, stages.test.ts, ending.test.ts.
const ROWS: readonly Row[] = [
  // 306192 Ealdwulf: +2 hit points for each resource token on him.
  { line: "306192:A:2", name: "gets +2 hit points for each resource token on him (3 tokens: 8 and 6 more)", layout: { stage: "306209", side: "B", staging: [{ code: "306192", resources: 3 }] }, act: [], expect: stat("306192", "hitPoints", 14) },

  // 306193 Narrow Crossing, side A: 3 tokens at the end of the planning phase, then the check of the printed costs (4 allies of cost 1 against 3 tokens).
  { line: "306193:A:1", name: "Forced: at the end of the planning phase the first player places 3 resource tokens on Narrow Crossing", layout: { stage: "306207", side: "A", phase: "Planning", staging: ["306193"] }, act: resolve("306193", "forced"), expect: resourcesOn("306193", 3) },
  { line: "306193:A:2", name: "Forced: after the tokens the player whose cards cost more than the tokens raises their threat by the difference (4 cost, 3 tokens: 1)", layout: { stage: "306207", side: "A", phase: "Planning", staging: ["306193"], play: ["ally", "ally", "ally", "ally"] }, act: resolve("306193", "forced"), expect: threat(29) },

  // 306194 Grimrede: X is 1 Per Player; immune to player card effects.
  { line: "306194:A:1", name: "X is 1 Per Player (2 players: Threat 2)", layout: { stage: "306208", side: "B", seats: 2, staging: ["306194"] }, act: [], expect: stat("306194", "threat", 2) },

  // 306195 West Bank: Narrow Crossing holds at most 10 tokens; Forced: at the end of the round each player raises their threat by 1.
  { line: "306195:A:2", name: "Narrow Crossing cannot have more than 10 resource tokens: 8 and 3 more make 10", layout: { stage: "306207", side: "A", phase: "Planning", staging: [{ code: "306193", resources: 8 }, "306195"] }, act: resolve("306193", "forced"), expect: resourcesOn("306193", 10) },
  { line: "306195:A:3", name: "Forced: at the end of the round each player raises their threat by 1", layout: { stage: "306207", side: "A", seats: 2, staging: ["306195"] }, act: announce("endOfRound"), expect: [threat(29, 0), threat(29, 1)] },

  // 306196 Rohan Renegade: a defending hero does not count its Defense; the shadow engages the next player and attacks at once.
  { line: "306196:A:1", name: "a hero defending against it does not count its Defense (Attack 3 against Defense 2: 3 damage, not 1)", layout: { stage: "306207", side: "A" }, act: [attack("306196"), defend("dh1")], expect: damageOn("dh1", 3) },
  { line: "306196:A:2", name: "Shadow: after the attack the attacking enemy engages the next player and attacks them at once (Attack 1 undefended: 1 damage to their hero)", layout: { stage: "306207", side: "A", seats: 2 }, act: attack("f3", { shadow: "306196", undefended: true }), expect: [damageOn("dh3", 1), damageOn("dh1", 1)] },

  // 306197 Dunland Axe-hand.
  { line: "306197:A:1", name: "Forced: after it engages you, either remove 1 token from the Fords objective (the first option)", layout: { stage: "306207", side: "A", staging: [{ code: "306193", resources: 3 }], engaged: ["306197"] }, act: [announce("engaged", undefined, { subject: "306197" }), answer("remove")], expect: resourcesOn("306193", 2) },
  { line: "306197:A:1", name: "Forced: after it engages you, or deal 2 damage among characters you control (no token to remove: the damage is forced)", layout: { stage: "306207", side: "A", staging: ["306193"], engaged: ["306197"] }, act: announce("engaged", undefined, { subject: "306197" }), expect: damageOn("dh1", 2) },
  { line: "306197:A:2", name: "Shadow: the attacking enemy gets +3 Attack (Attack 1 and 3: 4 damage)", layout: { stage: "306207", side: "A" }, act: [attack("f3", { shadow: "306197", undefended: true }), answer("keep")], expect: damageOn("dh1", 4) },
  { line: "306197:A:2", name: "Shadow: you may discard X cards from your hand to reduce this amount by X (2 cards: 2 damage, an empty hand)", layout: { stage: "306207", side: "A" }, act: [attack("f3", { shadow: "306197", undefended: true }), answer("discard 2")], expect: [damageOn("dh1", 2), handCount(0)] },

  // 306198 Fleet-footed Dunlending.
  { line: "306198:A:1", name: "Forced: after it engages you, discard an attachment you control", layout: { stage: "306207", side: "A", engaged: ["306198"], attached: [{ code: "attachment", to: "dh1" }] }, act: announce("engaged", undefined, { subject: "306198" }), expect: count("attachment", "discard", 1) },

  // 306199 Spurned Hillman.
  { line: "306199:A:2", name: "Forced: after it engages you, raise your threat by 1", layout: { stage: "306207", side: "A", engaged: ["306199"] }, act: announce("engaged", undefined, { subject: "306199" }), expect: threat(29) },

  // 306200 Contested Battleground: Forced when it becomes active; Shadow: raise your threat by the damage dealt.
  { line: "306200:A:2", name: "Forced: after it becomes the active location the first player removes 1 token from the Fords objective (the first option)", layout: { stage: "306208", side: "B", active: "306200", staging: [{ code: "306193", resources: 2 }] }, act: [announce("becameActive", "306200"), answer("remove")], expect: resourcesOn("306193", 1) },
  { line: "306200:A:3", name: "Shadow: after the attack the defending player raises their threat by the damage dealt (undefended, Attack 1: 1)", layout: { stage: "306207", side: "A" }, act: attack("f3", { shadow: "306200", undefended: true }), expect: [damageOn("dh1", 1), threat(29)] },

  // 306201 Defensive Outcrop: Dunland enemies get +1 Defense, and +1 Attack while it is the active location.
  { line: "306201:A:1", name: "Dunland enemies get +1 Defense (Dunland Chieftain 4: 5) and no Attack while it is not the active location", layout: { stage: "306207", side: "A", staging: ["306201", "300033"] }, act: [], expect: [stat("300033", "defense", 5), stat("300033", "attack", 4)] },
  { line: "306201:A:2", name: "while it is the active location Dunland enemies get +1 Attack (4: 5)", layout: { stage: "306207", side: "A", active: "306201", staging: ["300033"] }, act: [], expect: stat("300033", "attack", 5) },

  // 306202 North-South Road.
  { line: "306202:A:1", name: "Travel: each player deals 1 damage to a character they control", layout: { stage: "306207", side: "A", seats: 2, phase: "Travel", staging: ["306202"] }, act: [travel("306202"), answer("dh2")], expect: [damageOn("dh2", 1), damageOn("dh3", 1), damageOn("dh1", 0)] },

  // 306203 to 306205, the treacheries. The three things the first player discards: a resource, an ally and a random card from the hand.
  { line: "306203:A:1", name: "When Revealed: the first player discards 3 different things they control: a resource, an ally and a random card from their hand", layout: { stage: "306207", side: "A", heroResources: 1, play: ["ally"], hand: ["event"], deck: ["f0"] }, act: reveal("306203"), expect: [resourcesOn("dh1", 0), count("ally", "discard", 1), count("event", "discard", 1)] },
  { line: "306204:A:1", name: "When Revealed: a player who raised their threat for a damaged character deals no damage (1 damaged ally: threat 29)", layout: { stage: "306207", side: "A", play: [{ code: "ally", damage: 1 }], deck: ["f0"] }, act: [reveal("306204"), answer("stop")], expect: [threat(29), damageOn("dh1", 0), damageOn("dh2", 0)] },
  { line: "306204:A:1", name: "When Revealed: a player who raised nothing deals 1 damage to 3 different characters they control", layout: { stage: "306207", side: "A", play: ["ally"], deck: ["f0"] }, act: [reveal("306204"), answer("stop")], expect: [threat(28), damageOn("dh1", 1), damageOn("dh2", 1), damageOn("ally", 1)] },
  { line: "306205:A:1", name: "When Revealed: the first player deals 1 damage to each hero they control with a resource in its pool", layout: { stage: "306207", side: "A", heroResources: 1, deck: ["f0"] }, act: reveal("306205"), expect: [damageOn("dh1", 1), damageOn("dh2", 1), threat(28)] },
  { line: "306205:A:2", name: "Shadow: the attacking enemy gets +1 Attack (Attack 1 and 1: 2 damage)", layout: { stage: "306207", side: "A" }, act: attack("f3", { shadow: "306205", undefended: true }), expect: damageOn("dh1", 2) },

  // 306207 Crossing the Fords, side B.
  { line: "306207:B:1", name: "Grimrede cannot be optionally engaged or take damage", layout: { stage: "306207", side: "B", staging: ["306194"] }, act: [], expect: [flag("306194", "cannotBeOptionallyEngaged"), flag("306194", "cannotTakeDamage")] },

  // 306208 The Battle is Joined.
  { line: "306208:A:1", name: "When Revealed: with 2 players the cards are discarded until 1 enemy is, and it joins the staging area", layout: { stage: "306208", side: "A", seats: 2, deck: ["treachery", "f3"] }, act: resolve("306208", "whenRevealed"), expect: zone("f3", "staging") },

  // 306209 The Flight of Ealdwulf.
  { line: "306209:B:1", name: "Ealdwulf cannot be optionally engaged while the stage has quest points remaining", layout: { stage: "306209", side: "B", staging: ["306192"] }, act: [], expect: flag("306192", "cannotBeOptionallyEngaged") },
];

cardSpecs("blood-in-the-isen", ROWS);
