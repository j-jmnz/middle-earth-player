import type { Ask } from "../asks.ts";

// The choice words of The Three Trials (the-ring-maker part 5), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-three-trials --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-three-trials` prints each sentence.
// The stage choice of 08035:B:1 and the three 2B lines is the engine's (AdvanceToChosenStage), so no record holds it: its sentence and its three rows are `trialsChoice` (words/scenarios/ring-maker/trials-table.ts). The first player answers for the group there and at Hallowed Circle's travel cost.
// No choice here loses the game by itself, so no row carries a caution: a Guardian's last counter costs the engaged player an ally, an attack or damage, and the sentences say so.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 08040:A:2 (Forced): after the last time counter leaves Boar's Guardian, the engaged player discards an ally he controls. None: nothing happens.
  "08040:forced:1 @0.0 Pick": { owned: true, why: "its last time counter came off.", note: "Choose an ally you control to discard.", verb: "Discard" },

  // 08049:A:2 (Travel cost): the players exhaust 3 Key objectives, the Keys and not the heroes they lie on. One Pick for each Key; the engine refuses the travel without 3 ready ones.
  "08049:travel:1 @0 Pick": { note: "Hallowed Circle travel cost, Key 1 of 3: choose a ready Key objective the players control to exhaust. Its hero stays ready.", verb: "Exhaust" },
  "08049:travel:1 @2 Pick": { note: "Hallowed Circle travel cost, Key 2 of 3: choose another ready Key objective the players control to exhaust. Its hero stays ready.", verb: "Exhaust" },
  "08049:travel:1 @4 Pick": { note: "Hallowed Circle travel cost, Key 3 of 3: choose a third ready Key objective the players control to exhaust. Its hero stays ready.", verb: "Exhaust" },

  // 08051:A:1 (Travel): search the encounter deck and discard pile for a Spirit enemy and add it to the staging area. It is not revealed, so no Time and no When Revealed.
  "08051:travel:1 @0 SearchMove": { note: "Cursed Forest travel: search the encounter deck and discard pile for a Spirit enemy. Add it to the staging area; it is not revealed.", verb: "Add" },

  // 08051:A:2 (Shadow): if the attack destroys a character, the defending player removes 1 time counter from an enemy, if able. Only an enemy that holds a counter is offered.
  "08051:shadow:1 @0.0 Pick": { owned: true, why: "its attack destroyed a character.", note: "Choose an enemy that holds a time counter. It loses 1 time counter.", verb: "Remove" },

  // 903202:A:2, 903203:A:2, 903204:A:2 (Forced at the beginning of the encounter phase): the Spirit engages the player who controls the Key of its animal or is engaged with its Guardian; with two such players the first player chooses.
  "903202:forced:1 @0 EngageSeatOfKeyOrGuardian": { note: "Wolf Spirit: choose the player who controls Key of the Wolf or is engaged with Wolf's Guardian. Wolf Spirit engages that player.", verb: "Engage" },
  "903203:forced:1 @0 EngageSeatOfKeyOrGuardian": { note: "Boar Spirit: choose the player who controls Key of the Boar or is engaged with Boar's Guardian. Boar Spirit engages that player.", verb: "Engage" },
  "903204:forced:1 @0 EngageSeatOfKeyOrGuardian": { note: "Raven Spirit: choose the player who controls Key of the Raven or is engaged with Raven's Guardian. Raven Spirit engages that player.", verb: "Engage" },

  // 903205:A:2 (Travel): the first player chooses the enemy in play with a time counter that loses all its time counters to pay the travel cost; a Guardian heals 2 damage for each.
  "903205:travel:1 @0 Pick": { note: "Sacred Forest: choose the enemy in play that loses all its time counters to pay the travel cost. A Guardian heals 2 damage for each counter.", verb: "Remove", rowStats: ["attack"] },

  // 903206:A:2 (When Revealed): the first player returns the active location to the staging area or gives Haunted Pillars surge.
  "903206:whenRevealed:1 @0 Choose": { note: "Haunted Pillars: return the active location to the staging area, or Haunted Pillars gains surge." },
  "903206:whenRevealed:1 @0 return": { label: "Return the active location to the staging area" },
  "903206:whenRevealed:1 @0 surge": { label: "Haunted Pillars gains surge: reveal 1 more encounter card" },

  // 903207:A:2 (When Revealed): the first player attaches it to a hero, any player's, that has a Key objective attached.
  "903207:whenRevealed:1 @0 Pick": { note: "Cursed Burden: choose a hero with a Key to attach it to. That hero cannot quest, and cannot fight enemies that share a Trait with its Keys.", verb: "Attach" },
};
