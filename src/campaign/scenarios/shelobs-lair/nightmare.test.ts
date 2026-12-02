// Rules: mec112.saga-staging-rules, rr.shadow-effects, rr.forced, rr.travel, rr.cannot, rr.effects, rr.reveal, rr.engaged, rr.lasting-effects, rr.explored (data/rules/entries.json); ledger lines 907201:A:3, 907202:A:1, 907202:A:2, 907203:A:1, 907203:A:2, 907204:A:2, 907204:A:3, 907205:A:2,
// 907205:A:3, 907206:A:1, 907206:A:2, 907207:A:1, 907207:A:2, 907208:A:2, 907208:A:3. One row for each record of the Shelob's Lair Nightmare deck whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards); `cardSpecs` runs each row again with the records of
// its line removed and fails a row that still passes. What a row cannot hold (a record that leaves a case alone, the shadow cards kept past the combat phase, the travel bar, the seat of a destroyed character, the end of a lasting effect) is in nightmare-lines.test.ts, each title starting with its line id.
import { announce, answer, attack, cardSpecs, classFlag, committed, damageOn, defend, endRound, exhausted, flag, handCount, offers, resourcesOn, reveal, stat, travel, zone, type Row } from "../../../../test/harness/card-spec.ts";

const SHELOB = "144040";
const SMEAGOL = "144076";
const ROWS: readonly Row[] = [
  // 907202 Foul-smelling Cave. A:1 Forced: when it is explored, place 1 resource on Shelob, if able. A:2 Shadow: attacking enemy gets +1 Attack (+2 Attack instead if attacking enemy is Shelob).
  { line: "907202:A:1", name: "Forced: when it is explored 1 resource is placed on Shelob", layout: { staging: ["907202"], engaged: [{ code: SHELOB, seat: 0 }] }, act: announce("leftPlay", "907202", { explored: true }), expect: resourcesOn(SHELOB, 1) },
  { line: "907202:A:1", name: "Forced: Shelob in the staging area gets the resource too", layout: { staging: ["907202", SHELOB] }, act: announce("leftPlay", "907202", { explored: true }), expect: resourcesOn(SHELOB, 1) },
  { line: "907202:A:2", name: "Shadow: the attacker gets +1 Attack (1 + 1)", layout: {}, act: attack("f3", { shadow: "907202", undefended: true }), expect: damageOn("dh1", 2) },
  { line: "907202:A:2", name: "Shadow: Shelob gets +2 Attack instead (4 + 2)", layout: { engaged: [{ code: SHELOB, seat: 0 }] }, act: attack(SHELOB, { shadow: "907202", undefended: true }), expect: damageOn("dh1", 6) },

  // 907203 Torech Ungol. A:1 While it is in the staging area Shelob gets +1 Attack and +1 Defense. A:2 Travel: exhaust Smeagol to travel here.
  { line: "907203:A:1", name: "while it is in the staging area Shelob gets +1 Attack and +1 Defense (4 + 1)", layout: { staging: ["907203", SHELOB] }, act: [], expect: [stat(SHELOB, "attack", 5), stat(SHELOB, "defense", 5)] },
  { line: "907203:A:2", name: "Travel: Smeagol is exhausted to travel here", layout: { phase: "Travel", staging: ["907203"], play: [SMEAGOL], engaged: ["f3"], deck: ["f0"] }, act: travel("907203"), expect: [exhausted(SMEAGOL), zone("907203", "activeLocation")] },
  { line: "907203:A:2", name: "Travel: with no Smeagol in play the players cannot travel here", layout: { phase: "Travel", staging: ["907203"] }, act: [], expect: offers("Travel", undefined, false) },

  // 907204 Cobwebbed Tunnel. A:2 While it is in the staging area each Underground location in the staging area gets +1 Threat and +5 quest points. A:3 Travel: the first player reveals an encounter card to travel here.
  { line: "907204:A:2", name: "while it is in the staging area each Underground location there, itself included, gets +1 Threat and +5 quest points", layout: { staging: ["907204", "907203"] }, act: [], expect: [stat("907203", "threat", 3), stat("907204", "threat", 3), stat("907203", "questPoints", 9)] },
  { line: "907204:A:3", name: "Travel: the first player reveals an encounter card to travel here", layout: { phase: "Travel", staging: ["907204"], engaged: ["f3"], deck: ["f0"] }, act: travel("907204"), expect: [zone("907204", "activeLocation"), zone("f0", "staging")] },
  { line: "907204:A:3", name: "Travel: with no encounter card to reveal the players cannot travel here", layout: { phase: "Travel", staging: ["907204"] }, act: [], expect: offers("Travel", undefined, false) },

  // 907205 Orc of Minas Morgul. A:2 When Revealed: either discard a random card from your hand, or engage Orc of Minas Morgul and reveal an additional encounter card. A:3 Shadow: attacking enemy gets +2 Attack.
  { line: "907205:A:2", name: "When Revealed: the first option discards a random card from your hand", layout: { hand: ["f0"], deck: ["f0", "f0"] }, act: [reveal("907205"), answer("discard")], expect: handCount(0) },
  { line: "907205:A:2", name: "When Revealed: the second option engages the Orc and reveals an additional encounter card", layout: { hand: ["f0"], deck: ["f0", "f0"] }, act: [reveal("907205"), answer("engage")], expect: [zone("907205", "engaged"), zone("f0", "staging")] },
  { line: "907205:A:3", name: "Shadow: the attacker gets +2 Attack (1 + 2)", layout: {}, act: attack("f3", { shadow: "907205", undefended: true }), expect: damageOn("dh1", 3) },

  // 907206 Under-gate Sentry. A:1 Forced: after it attacks and destroys a character you control, discard a random card from your hand. A:2 Shadow: either discard a random card from your hand, or exhaust a character you control.
  { line: "907206:A:1", name: "Forced: after it destroys a character you control you discard a random card from your hand", layout: { hand: ["f0"], play: [{ code: "ally", damage: 1 }] }, act: [attack("907206"), defend("ally")], expect: handCount(0) },
  { line: "907206:A:2", name: "Shadow: the first option discards a random card from your hand", layout: { hand: ["f0"] }, act: [attack("f3", { shadow: "907206", undefended: true }), answer("discard")], expect: handCount(0) },
  { line: "907206:A:2", name: "Shadow: the second option exhausts a character you control", layout: { hand: ["f0"] }, act: [attack("f3", { shadow: "907206", undefended: true }), answer("exhaust")], expect: exhausted("dh1") },
  { line: "907206:A:2", name: "Shadow: with an empty hand only the exhaust option remains", layout: { hand: [] }, act: [attack("f3", { shadow: "907206", undefended: true }), answer("dh1")], expect: exhausted("dh1") },

  // 907207 Impenetrable Dark. A:1 When Revealed: each player removes a character he controls from the quest and exhausts that character. Until the end of the round, characters cannot be readied by player card effects. A:2 Shadow: exhaust a character you control; until the end of the round that character cannot ready.
  { line: "907207:A:1", name: "When Revealed: a character you control is removed from the quest and exhausted", layout: { committed: ["dh1", "dh2"], deck: ["f0"] }, act: reveal("907207"), expect: [committed("dh1", false), exhausted("dh1")] },
  { line: "907207:A:1", name: "When Revealed: until the end of the round no character can be readied by a player card effect", layout: { committed: ["dh1", "dh2"], deck: ["f0"] }, act: reveal("907207"), expect: [classFlag("dh1", "cannotReadyByPlayerCard"), classFlag("dh2", "cannotReadyByPlayerCard")] },
  { line: "907207:A:1", name: "When Revealed: a character in play that was not committed cannot be readied by a player card effect either", layout: { committed: ["dh1"], deck: ["f0"], play: ["ally"] }, act: reveal("907207"), expect: classFlag("ally", "cannotReadyByPlayerCard") },
  { line: "907207:A:2", name: "Shadow: a character you control is exhausted and cannot ready", layout: {}, act: attack("f3", { shadow: "907207", undefended: true }), expect: [exhausted("dh1"), flag("dh1", "cannotReady")] },
  { line: "907207:A:2", name: "Shadow: the refresh phase does not ready it", layout: {}, act: [attack("f3", { shadow: "907207", undefended: true }), endRound], expect: exhausted("dh1") },

  // 907208 Growing Stench. A:2 When Revealed: deal Growing Stench to Shelob as a facedown shadow card. A:3 Shadow: defending character cannot ready; if the attacking enemy is Shelob and this attack destroys a character, place 1 resource on Shelob.
  { line: "907208:A:2", name: "When Revealed: it is dealt to Shelob engaged with a player as a facedown shadow card", layout: { engaged: [{ code: SHELOB, seat: 0 }], deck: ["f0"] }, act: reveal("907208"), expect: zone("907208", "shadow") },
  { line: "907208:A:2", name: "When Revealed: it is dealt to Shelob in the staging area as well", layout: { staging: [SHELOB], deck: ["f0"] }, act: reveal("907208"), expect: zone("907208", "shadow") },
  { line: "907208:A:3", name: "Shadow: the defending character cannot ready", layout: { play: ["ally"] }, act: [attack("f3", { shadow: "907208" }), defend("ally")], expect: flag("ally", "cannotReady") },
  { line: "907208:A:3", name: "Shadow: the defending character still cannot ready after the round ends (no duration is printed)", layout: { play: ["ally"] }, act: [attack("f3", { shadow: "907208" }), defend("ally"), endRound], expect: flag("ally", "cannotReady") },
  { line: "907208:A:3", name: "Shadow: when Shelob attacks and the attack destroys a character 1 resource is placed on her", layout: { play: [{ code: "ally", damage: 1 }], engaged: [{ code: SHELOB, seat: 0 }] }, act: [attack(SHELOB, { shadow: "907208" }), defend("ally")], expect: resourcesOn(SHELOB, 1) },
];
cardSpecs("shelobs-lair", ROWS);
