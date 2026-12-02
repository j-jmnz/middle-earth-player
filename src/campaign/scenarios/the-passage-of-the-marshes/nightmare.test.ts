// Rules: mec112.mire, mec112.gollum-smeagol, rr.forced, rr.travel, rr.cannot, rr.explored, rr.shadow-effects, rr.first-player, rr.effects, rr.search, faq.additional-attacks (data/rules/entries.json); ledger lines 907001:A:2, 907002:A:1, 907002:A:2, 907002:A:3, 907003:A:1,
// 907003:A:2, 907003:A:3, 907004:A:1, 907004:A:2, 907004:A:3, 907005:A:2, 907005:A:3, 907006:A:1, 907006:A:3, 907007:A:1, 907007:A:2, 907008:A:2, 907008:A:3. One row for each record of the Passage of the Marshes Nightmare deck whose behaviour needs a game moment (a line id, the table
// by zone, one action, what must hold afterwards); `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes. What a row cannot hold (a record that leaves a case alone, the seat a search or a bar belongs to, the Mire X discards and
// the Fellowship cost) is in nightmare-lines.test.ts, each title starting with its line id. Rules read on a table built from a layout (tableFromLayout).
import { announce, answer, attack, attackersOf, cardSpecs, damageOn, defend, endPhase, exhausted, handCount, reveal, resourcesOn, stat, threat, travel, zone, flag, type Row } from "../../../../test/harness/card-spec.ts";

const TWO = { seats: 2 } as const;
const GOLLUM = "144075";
const SMEAGOL = "144076";
// An enemy engaged with the first seat: the round stops at its attack in the combat phase.
const HELD = { engaged: ["f3"], deck: ["f0", "f0", "f0"] } as const;
const ROWS: readonly Row[] = [
  // 907001 The Passage of the Marshes Nightmare. A:2 Forced: when a location in the staging area is explored, raise each player's threat by X, X that location's Mire value.
  { line: "907001:A:2", name: "when a location in the staging area is explored each player raises their threat by its Mire value (Candle-lit Pool, Mire 3: 28 + 3)", layout: { ...TWO, nightmare: "907001", staging: ["907003"] }, act: announce("locationExplored", "907003"), expect: [threat(31, 0), threat(31, 1)] },
  { line: "907001:A:2", name: "the Mire value is read from the location after it has left play (Festering Mire, Mire 2)", layout: { ...TWO, nightmare: "907001", discard: ["907002"] }, act: announce("locationExplored", "907002"), expect: [threat(30, 0), threat(30, 1)] },

  // 907002 Festering Mire. A:1 Mire 2. A:2 Forced: when it is discarded by the Mire keyword each player discards their hand. A:3 Travel: each player discards 1 random card from their hand to travel here.
  { line: "907002:A:1", name: "Mire 2: the keyword value is 2", layout: { staging: ["907002"] }, act: [], expect: stat("907002", "mire", 2) },
  { line: "907002:A:2", name: "when it is discarded by Mire each player discards their hand", layout: { ...TWO, staging: ["907002"], hand: ["f0", "f0"] }, act: announce("discardedByMire", "907002"), expect: [handCount(0, 0), handCount(0, 1)] },
  { line: "907002:A:3", name: "Travel: each player discards 1 random card from their hand to travel here", layout: { ...TWO, phase: "Travel", staging: ["907002"], hand: ["f0", "f0"], ...HELD }, act: travel("907002"), expect: [handCount(1, 0), handCount(1, 1), zone("907002", "activeLocation")] },

  // 907003 Candle-lit Pool. A:1 Mire 3. A:2 Forced: when it is discarded by Mire each player searches the encounter deck and discard pile for an Undead enemy and puts it into play engaged with him. A:3 Travel: spend 2 Fellowship resources to travel here.
  { line: "907003:A:1", name: "Mire 3: the keyword value is 3", layout: { staging: ["907003"] }, act: [], expect: stat("907003", "mire", 3) },
  { line: "907003:A:2", name: "when it is discarded by Mire each player puts an Undead enemy found in the deck into play engaged", layout: { ...TWO, staging: ["907003"], deck: ["144016", "144017"] }, act: announce("discardedByMire", "907003"), expect: [zone("144016", "engaged"), zone("144017", "engaged")] },
  { line: "907003:A:2", name: "the encounter discard pile is searched too", layout: { staging: ["907003"], deck: ["f0"], discard: ["144016"] }, act: announce("discardedByMire", "907003"), expect: [zone("144016", "engaged")] },

  // 907004 Great Reed Thicket. A:1 Mire 2. A:2 Forced: when it is discarded by Mire, either flip Smeagol to Gollum, or Gollum makes an immediate attack. A:3 Travel: exhaust Smeagol to travel here.
  { line: "907004:A:1", name: "Mire 2: the keyword value is 2", layout: { staging: ["907004"] }, act: [], expect: stat("907004", "mire", 2) },
  { line: "907004:A:2", name: "when it is discarded by Mire the first option flips Smeagol to Gollum", layout: { play: [SMEAGOL], staging: ["907004"] }, act: announce("discardedByMire", "907004"), expect: zone("144075", "engaged") },
  { line: "907004:A:2", name: "the second option makes Gollum attack at once (2 damage on the undefended hero)", layout: { engaged: [{ code: GOLLUM, seat: 0 }], staging: ["907004"] }, act: [announce("discardedByMire", "907004"), endPhase], expect: damageOn("dh1", 2) },
  { line: "907004:A:3", name: "Travel: Smeagol is exhausted to travel here", layout: { phase: "Travel", staging: ["907004"], play: [SMEAGOL], ...HELD }, act: travel("907004"), expect: [exhausted(SMEAGOL), zone("907004", "activeLocation")] },

  // 907005 Pale Faces. A:2 Forced: when it attacks, raise your threat by 4. A:3 Shadow: attacking enemy gets +X Attack, X the Mire X value of the active location.
  { line: "907005:A:2", name: "Forced: when it attacks the engaged player raises their threat by 4", layout: { engaged: ["907005"], deck: ["f0"] }, act: attack("907005", { undefended: true }), expect: threat(32) },
  { line: "907005:A:3", name: "Shadow: the attacker gets +2 Attack with Festering Mire (Mire 2) active (1 + 2)", layout: { active: "907002" }, act: attack("f3", { shadow: "907005", undefended: true }), expect: damageOn("dh1", 3) },
  { line: "907005:A:3", name: "Shadow: the attacker gets +3 Attack with Candle-lit Pool (Mire 3) active (1 + 3)", layout: { active: "907003" }, act: attack("f3", { shadow: "907005", undefended: true }), expect: damageOn("dh1", 4) },

  // 907006 Rotting Thing. A:1 Cannot have attachments. A:3 Forced: after it attacks and destroys a character, place 1 mire token on the active location for each excess point of damage.
  { line: "907006:A:1", name: "it cannot have attachments", layout: { staging: ["907006"] }, act: [], expect: flag("907006", "cannotHaveAttachments") },
  { line: "907006:A:3", name: "Forced: after it destroys a character 1 mire token goes on the active location for each excess point of damage", layout: { active: "place", play: [{ code: "ally", damage: 1 }] }, act: [attack("907006"), defend("ally")], expect: resourcesOn("place", 4) },

  // 907007 Rot and Vapors. A:1 When Revealed: each player must choose: raise your threat by 1 for each questing character you control, or deal 1 damage to each character you control. A:2 Shadow: attacking enemy gets +1 Attack; if this attack destroys a character, place 1 mire token on the active location.
  { line: "907007:A:1", name: "When Revealed: the first option raises threat by 1 for each questing character (2 heroes: 28 + 2)", layout: { committed: ["dh1", "dh2"], deck: ["f0"] }, act: [reveal("907007"), answer("threat")], expect: threat(30) },
  { line: "907007:A:1", name: "When Revealed: the second option deals 1 damage to each character you control", layout: { committed: ["dh1", "dh2"], deck: ["f0"] }, act: [reveal("907007"), answer("damage")], expect: [damageOn("dh1", 1), damageOn("dh2", 1)] },
  { line: "907007:A:1", name: "When Revealed: each player chooses in turn, the second seat with no questing character having only the damage option", layout: { ...TWO, committed: ["dh1"], deck: ["f0"] }, act: [reveal("907007"), answer("threat")], expect: [threat(29, 0), threat(28, 1)] },
  { line: "907007:A:2", name: "Shadow: the attacker gets +1 Attack", layout: {}, act: attack("f3", { shadow: "907007", undefended: true }), expect: damageOn("dh1", 2) },
  { line: "907007:A:2", name: "Shadow: when the attack destroys a character 1 mire token goes on the active location", layout: { active: "place", play: [{ code: "ally", damage: 1 }] }, act: [attack("f3", { shadow: "907007" }), defend("ally")], expect: resourcesOn("place", 1) },

  // 907008 Gollum's Rage. A:2 When Revealed: deal Gollum's Rage to Gollum as a facedown shadow card, if able. A:3 Shadow: if attacking enemy is Gollum, it gets +1 Attack and makes an additional attack against you after this one.
  { line: "907008:A:2", name: "When Revealed: it is dealt to Gollum facedown as a shadow card", layout: { engaged: [{ code: GOLLUM, seat: 0 }], deck: ["f0"] }, act: reveal("907008"), expect: zone("907008", "shadow") },
  { line: "907008:A:2", name: "When Revealed: it is dealt to Gollum in the staging area too", layout: { staging: [GOLLUM], deck: ["f0"] }, act: reveal("907008"), expect: zone("907008", "shadow") },
  { line: "907008:A:3", name: "Shadow: Gollum gets +1 Attack (2 + 1) and makes an additional attack (2 more)", layout: { engaged: [{ code: GOLLUM, seat: 0 }] }, act: attack(GOLLUM, { shadow: "907008", undefended: true }), expect: [damageOn("dh1", 5), attackersOf("dh1", [GOLLUM, GOLLUM])] },
];
cardSpecs("the-passage-of-the-marshes", ROWS);
