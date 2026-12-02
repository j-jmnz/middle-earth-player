// Rules: rr.setup, rr.search, rr.damage, rr.defending-player, rr.effects, rr.travel, rr.cancel, rr.ready, rr.player-elimination, rr.deckbuilding, rr.step-6-4-2, rr.step-6-4-3, faq.cancel-encounter-effect, faq.lasting-effects (data/rules/entries.json).
import { describe, it } from "vitest";

import { announce, answer, attack, attachedTo, cardSpecs, count, damageOn, defend, exhausted, flag, reveal, resolve, stat, travel, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for the Deadmen's Dike Nightmare deck (903919 to 903927): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests). What a row cannot say is a test in nightmare-lines.test.ts titled with the line id.
// The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points. Every row has a deck of six: stage 1B eliminates a player with an empty deck (09073:B:3).
const SETUP = "903919";
const HORDE = "903920";
const CURSED = "903921";
const PALACE = "903922";
const STREET = "903923";
const DECREPIT = "903924";
const FEAR = "903925";
const CURSE = "903926";
const COURAGE = "903927";
const OLD_CURSED = "09061";
const SIX = ["filler", "filler", "filler", "filler", "filler", "filler"];

const ROWS: readonly Row[] = (
  [
    { line: "903919:A:2", name: "Setup: a deck over 50 cards is brought down to 50, the cards beyond taken from the top and removed from the game, not discarded", layout: { nightmare: SETUP, deckOf: Array<string>(54).fill("filler") }, act: resolve(SETUP, "setup"), expect: [count("filler", "deck", 50), count("filler", "discard", 0)] },
    { line: "903919:A:3", name: "Setup: each player searches the encounter deck for a Cursed Dead (either printing) and puts it in the encounter discard pile", layout: { nightmare: SETUP, seats: 2, deck: [OLD_CURSED, CURSED, "f0"] }, act: resolve(SETUP, "setup"), expect: [count(OLD_CURSED, "encounterDiscard", 1), count(CURSED, "encounterDiscard", 1)] },

    { line: "903920:A:1", name: "Undead Horde cannot have attachments", layout: { staging: [HORDE] }, act: [], expect: flag(HORDE, "cannotHaveAttachments") },
    { line: "903920:A:2", name: "Each point of combat damage beyond the remaining hit points of the character damaged discards 1 card from the top of the deck: attack 6 on an ally with 3 hit points discards 3", layout: { play: ["ally"] }, act: [attack(HORDE), defend("ally")], expect: count("filler", "deck", 3) },

    { line: "903921:A:1", name: "When Revealed: each Cursed Dead in the encounter discard pile is put into play in the staging area", layout: { discard: [OLD_CURSED, OLD_CURSED], deck: ["f0"] }, act: reveal(CURSED), expect: count(OLD_CURSED, "staging", 2) },
    { line: "903921:A:2", name: "Shadow: the attacker gets +1 Attack", layout: {}, act: attack("f3", { shadow: CURSED, undefended: true }), expect: damageOn("dh1", 2) },

    { line: "903922:A:1", name: "Action: the player discards the top 2 cards of his deck and Palace Ruins' Threat falls by 2 until the end of the phase", layout: { staging: [PALACE] }, act: [resolve(PALACE, "action"), answer("x2")], expect: [count("filler", "deck", 4), stat(PALACE, "threat", 7)] },
    { line: "903922:A:2", name: "Shadow: the defending player discards 1 card from the top of his deck for each Undead enemy engaged with him", layout: { engaged: [{ code: CURSED, seat: 0 }] }, act: attack("f3", { shadow: PALACE, undefended: true }), expect: count("filler", "deck", 5) },

    { line: "903923:A:1", name: "While in the staging area each other Fornost location gets +1 Threat", layout: { staging: [STREET, DECREPIT] }, act: [], expect: [stat(DECREPIT, "threat", 6), stat(STREET, "threat", 1)] },
    { line: "903923:A:2", name: "Travel: the topmost enemy of the encounter discard pile returns to the staging area", layout: { phase: "Travel", staging: [STREET], discard: ["f3"] }, act: travel(STREET), expect: [zone("f3", "staging"), zone(STREET, "activeLocation")] },
    { line: "903923:A:3", name: "Shadow: each Undead enemy engaged with the defending player, the attacker included, gets +1 Attack and +1 Defense", layout: { engaged: [{ code: CURSED, seat: 0 }] }, act: attack(CURSED, { shadow: STREET, undefended: true }), expect: [stat(CURSED, "attack", 4), stat(CURSED, "defense", 2)] },

    { line: "903924:A:2", name: "Shadow: the defending player discards 3 cards from the top of his deck", layout: {}, act: [attack("f3", { shadow: DECREPIT }), defend("dh1"), answer("discard")], expect: [count("filler", "deck", 3), damageOn("dh1", 0)] },
    { line: "903924:A:2", name: "Shadow: or the attack is considered undefended: the damage lands on the hero without the defender", layout: {}, act: [attack("f3", { shadow: DECREPIT }), defend("dh1"), answer("undefended")], expect: [count("filler", "deck", 6), damageOn("dh1", 1)] },

    { line: "903924:A:2", name: "Shadow: an attack with no defender cannot be treated as undefended, so the 3 cards are discarded", layout: {}, act: attack("f3", { shadow: DECREPIT, undefended: true }), expect: [count("filler", "deck", 3), damageOn("dh1", 1)] },

    { line: "903925:A:2", name: "When Revealed: it attaches to a hero chosen by the first player and exhausts it", layout: { deck: ["f0"] }, act: [reveal(FEAR), answer("dh1")], expect: [attachedTo(FEAR, "dh1"), exhausted("dh1")] },

    { line: "903926:A:2", name: "When Revealed: with no card discarded by any player it gains surge, and the next card is revealed", layout: { deck: ["f0", "f0"] }, act: reveal(CURSE), expect: zone("f0", "staging") },

    { line: "903927:A:2", name: "When Revealed: each player places the top 8 cards of his deck facedown under it, all of a smaller deck", layout: { deck: ["f0"] }, act: reveal(COURAGE), expect: count("filler", "deck", 0) },
    { line: "903927:A:3", name: "Forced: when it is defeated each card under it is shuffled into its owner's deck", layout: { staging: [COURAGE], under: [{ code: "filler", to: COURAGE, owner: 0 }] }, act: announce("questDefeated", COURAGE), expect: count("filler", "deck", 7) },
  ] as readonly Row[]
).map((row) => ({ ...row, layout: { deckOf: SIX, ...row.layout } }));

if (ROWS.length > 0) cardSpecs("deadmens-dike", ROWS);
else describe("deadmens-dike Nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));
