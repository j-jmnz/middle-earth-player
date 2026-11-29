// Rules: rr.the-word-choose, rr.first-player, rr.shadow-effects, rr.threat-elimination-level (data/rules/entries.json); ledger lines 21017:A:2, 21029:A:1, 21040:A:1, 21042:A:3, 21044:A:1, 21047:A:3.
// The choice words of the Vengeance of Mordor encounter cards that more than one scenario deals (Easterling Captain, Easterling Horse, Fanaticism, Ulchor's Rage, the hand discard of the Power of Mordor, An Arduous Journey, Messenger from Mordor, Overwhelmed, Rhûn Backstabber, Seedy Tavern, Sword of Rhûn, Recurve Bow). A game reads only its own scenario's asks file, so each scenario spreads the entries of the cards it deals into its own (`...vengeanceOfMordorAsks("21040", "21042")`): the asks test refuses an entry of a card the scenario does not deal.
import type { Condition, PickSpec } from "../../catalog/boundary.ts";

import type { Ask } from "./asks.ts";
import { ACTIVE_THREAT, ANY_SEAT_ELIMINATED, ELIMINATES_ANY, ELIMINATES_OWNER, NO_ACTIVE_LOCATION } from "./asks-conditions.ts";

// The player who raises their own threat by 2 (the Overwhelmed shadow, the Rhûn Backstabber) reaches the elimination level.
const ELIMINATED_BY_TWO: Condition = { kind: "raiseEliminates", raise: 2 };

// "The Easterling enemy with no Fanaticism", the cards PickLowestDefense takes the lowest Defense among.
const FANATICISM_CANDIDATE: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Easterling", hasAttachment: { names: ["Fanaticism"], none: true } };

// The first player's Thane Ulchor and his current Attack for Ulchor's Rage.
const ULCHOR: PickSpec = { type: "enemy", control: "any", names: ["Thane Ulchor"], staging: true };
// "The Easterling enemy in the staging area with no copy of the attachment that has the lowest Attack / highest engagement cost", the cards the first player chooses among.
const EASTERLING = { type: "enemy", control: "any", staging: true, trait: "Easterling" } as const;
const LOWEST_ATTACK = (title: string): PickSpec => ({ ...EASTERLING, hasAttachment: { names: [title], none: true }, lowestAttack: true });
const HIGHEST_COST = (title: string): PickSpec => ({ ...EASTERLING, hasAttachment: { names: [title], none: true }, highestEngagementCost: true });

const ALL: Readonly<Record<string, Ask>> = {
  // 21017:A:2 (Forced when it would take damage): discard an Easterling attachment from it, then cancel the damage.
  "21017:forced:2 @0 Pick": { note: "Easterling Captain would take damage: choose an Easterling attachment on him to discard. The damage is canceled.", verb: "Discard" },
  // 21019 (When Revealed): Easterling Horse attaches to the Easterling enemy with the lowest engagement cost and no Horse; the first player breaks a tie.
  "21019:whenRevealed:1 @0 Pick": { note: "Easterling Horse: choose the Easterling enemy with the lowest engagement cost and no Horse. The Horse attaches to it and it returns to the staging area.", verb: "Attach" },
  // 21059:A:1 (When Revealed): Thane Ulchor makes an immediate attack against the first player.
  "21059:whenRevealed:1 @0 Pick": { note: "{card}: choose Thane Ulchor. He attacks {owner} now ({ulchorAttack} Attack).", named: { ulchor: { pick: ULCHOR, otherwise: "Thane Ulchor" } }, verb: "Attack" },

  // 21068:A:1 (When Revealed): each player with more than 5 cards in hand discards down to 5.
  "21068:whenRevealed:1 @0.0 DiscardFromHand": {
    owned: true,
    why: "it was revealed.",
    note: [
      { when: { kind: "less", left: { hand: true }, right: 7 }, text: "Discard 1 card from your hand until you hold 5." },
      { text: "Discard {n} cards from your hand, one at a time, until you hold 5." },
    ],
    bind: { n: { hand: true, plus: -5 } },
    verb: "Discard",
  },

  // 21060:A:2 (When Revealed): attach to the Easterling enemy with the lowest Defense that has no Fanaticism; the first player chooses among those tied.
  "21060:whenRevealed:1 @0 PickLowestDefense": {
    note: "{card}: {lowTied} Easterling enemies are tied for the lowest Defense ({lowDefense}) and have no Fanaticism. Choose the one it attaches to.",
    named: { low: { pick: FANATICISM_CANDIDATE, otherwise: "the same" } },
    verb: "Attach",
  },
  // 21022:A:3 (When Revealed): attach to the Easterling enemy with the lowest Attack that has no Sword of Rhûn.
  "21022:whenRevealed:1 @0 Pick": {
    note: "{card}: {tied} Easterling enemies are tied for the lowest Attack ({lowAttack}) and have no Sword of Rhûn. Choose the one it attaches to.",
    bind: { tied: { count: LOWEST_ATTACK("Sword of Rhûn") } },
    named: { low: { pick: LOWEST_ATTACK("Sword of Rhûn"), otherwise: "the same" } },
    verb: "Attach",
  },
  // 21023:A:3 (When Revealed): attach to the Easterling enemy with the highest engagement cost that has no Recurve Bow.
  "21023:whenRevealed:1 @0 Pick": {
    note: "{card}: {tied} Easterling enemies are tied for the highest engagement cost ({highCost}) and have no Recurve Bow. Choose the one it attaches to.",
    bind: { tied: { count: HIGHEST_COST("Recurve Bow") } },
    named: { high: { pick: HIGHEST_COST("Recurve Bow"), otherwise: "the same" } },
    verb: "Attach",
  },
  // 21029:A:1 (each player cannot ready more than 6 characters in the refresh phase): the player keeps the exhausted characters beyond 6 exhausted.
  "21029:forced:1 @0.0 CapRefresh": { owned: true, why: "only 6 of your characters ready this refresh phase.", note: "{ready} exhausted characters would ready. Choose {left} of them to stay exhausted.", verb: "Keep exhausted" },

  // 21040:A:1 (When Revealed): the first player chooses for all: each player raises threat by the active location's Threat, or Messenger from Mordor attacks the first player.
  "21040:whenRevealed:1 @0 Choose": { note: "{card}: {owner} chooses for all the players. Either each player raises their threat by the active location's Threat, or it attacks the first player now." },
  "21040:whenRevealed:1 @0 threat": {
    label: [
      { when: NO_ACTIVE_LOCATION, text: "Each player raises threat by 0 (no active location)" },
      { text: "Each player raises threat by {raise}" },
    ],
    bind: { raise: ACTIVE_THREAT },
    caution: ELIMINATES_ANY(ANY_SEAT_ELIMINATED(ACTIVE_THREAT)),
  },
  "21040:whenRevealed:1 @0 attack": { label: "{card} attacks {owner} now ({attack} Attack)", bind: { attack: { stat: "attack", of: "self" } } },

  // 21042:A:3 (Shadow): the defending player raises their threat by 2, or the attacking enemy cannot take damage this round.
  "21042:shadow:1 @0 Choose": { owned: true, why: "shadow effect.", note: "Raise your threat by 2, or the attacking enemy takes no damage this round." },
  "21042:shadow:1 @0 threat": { label: "Raise your threat by 2", caution: ELIMINATES_OWNER(ELIMINATED_BY_TWO) },
  "21042:shadow:1 @0 damage": { label: "{host} takes no damage this round" },

  // 21044:A:1 (Forced after Rhûn Backstabber engages you): raise your threat by 2, or discard an ally you control with printed cost 2 or higher.
  "21044:forced:1 @0 Choose": { owned: true, why: "it engaged you.", note: "Raise your threat by 2, or discard an ally you control with printed cost 2 or higher." },
  "21044:forced:1 @0 threat": { label: "Raise your threat by 2", caution: ELIMINATES_OWNER(ELIMINATED_BY_TWO) },
  "21044:forced:1 @0 discard": { label: "Discard an ally of cost 2 or more" },
  "21044:forced:1 @0.discard.0 Pick": { owned: true, why: "discard an ally.", note: "Choose one you control with printed cost 2 or higher.", verb: "Discard" },

  // 21047:A:3 (Seedy Tavern, Travel): look at the top 5 cards of the encounter deck and put one facedown under it.
  "21047:travel:1 @1 PickEncounter": { note: "Seedy Tavern: to travel here, choose 1 of the top 5 encounter cards to put facedown under it. The other 4 are shuffled back.", verb: "Hide" },
};

/** The entries of these cards (their codes) of the shared table. */
export const vengeanceOfMordorAsks = (...codes: readonly string[]): Readonly<Record<string, Ask>> => Object.fromEntries(Object.entries(ALL).filter(([key]) => codes.some((code) => key.startsWith(`${code}:`))));
