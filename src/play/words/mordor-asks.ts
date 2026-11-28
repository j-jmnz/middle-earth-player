// Rules: rr.the-word-choose, rr.first-player, rr.shadow-effects, rr.threat-elimination-level (data/rules/entries.json); ledger lines 21017:A:2, 21029:A:1, 21040:A:1, 21042:A:3, 21044:A:1, 21047:A:3.
// The choice words of the Vengeance of Mordor encounter cards that more than one scenario deals (Easterling Captain, Easterling Horse, An Arduous Journey, Messenger from Mordor, Overwhelmed, Rhûn Backstabber, Seedy Tavern). A game reads only its own scenario's asks file, so each scenario spreads the entries of the cards it deals into its own (`...vengeanceOfMordorAsks("21040", "21042")`): the asks test refuses an entry of a card the scenario does not deal.
import type { Condition } from "../../catalog/boundary.ts";

import type { Ask } from "./asks.ts";
import { ACTIVE_THREAT, ANY_SEAT_ELIMINATED, ELIMINATES_ANY, ELIMINATES_OWNER, NO_ACTIVE_LOCATION } from "./asks-conditions.ts";

// The player who raises their own threat by 2 (the Overwhelmed shadow, the Rhûn Backstabber) reaches the elimination level.
const ELIMINATED_BY_TWO: Condition = { kind: "raiseEliminates", raise: 2 };

const ALL: Readonly<Record<string, Ask>> = {
  // 21017:A:2 (Forced when it would take damage): discard an Easterling attachment from it, then cancel the damage.
  "21017:forced:2 @0 Pick": { note: "Easterling Captain would take damage: choose an Easterling attachment on him to discard. The damage is canceled.", verb: "Discard" },
  // 21019 (When Revealed): Easterling Horse attaches to the Easterling enemy with the lowest engagement cost and no Horse; the first player breaks a tie.
  "21019:whenRevealed:1 @0 Pick": { note: "Easterling Horse: choose the Easterling enemy with the lowest engagement cost and no Horse. The Horse attaches to it and it returns to the staging area.", verb: "Attach" },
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
