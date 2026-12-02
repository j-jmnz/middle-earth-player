// The captured family's pieces (src/catalog/families/captured.ts, Escape from Mount Gram; engine: src/rules/families/captured): templates, the three conditions, and the samples read-fields checks them with.
import { amt, type ConditionTemplates, type Samples, type Templates } from "../family-kit.ts";
import { str } from "../kit.ts";

const END = { top: "top", bottom: "bottom" } as const;

export const CAPTURED_TEMPLATES: Templates = {
  Capture: (i, ctx) => ({ text: `Capture ${amt(i.amount, ctx)} (a marker, the verb does nothing when run): when this card enters play (revealed, added to the staging area, put into play engaged, or a quest card that becomes a stage), before its When Revealed resolves, each player sharing its staging area captures the top ${amt(i.amount, ctx)} cards of their captured deck underneath it (fewer when the deck is shorter)`, read: ["amount"] }),
  CaptureFromDeck: (i, ctx) => ({
    text: `${i.who === "eachSeat" ? "each living player, the first player first," : "the acting player"} captures ${amt(i.amount, ctx)} cards from the ${END[i.end as keyof typeof END] ?? str(i.end)} of their captured deck underneath ${i.under === "self" ? "this card" : `the card in play with code ${str((i.under as { code?: unknown }).code)}`} (the cards that are left when the deck is shorter)`,
    read: ["amount", "end", "under", "who"],
  }),
  CaptureInsteadOfDamage: () => ({ text: "an ally the attack would damage is captured underneath the attacking enemy instead, with no damage dealt (on the enemy this is a marker the damage step reads; as a Shadow effect it makes the attack in progress do it)", read: [] }),
  PutCapturedIntoPlay: () => ({ text: "the last card picked is put into play at no cost under its owner: an ally or a hero, or an attachment attached to a hero its owner controls (the owner chooses which when several can have it); any other card stays where it is", read: [] }),
  PrepareCapturedDeck: () => ({ text: "Setup, for each player after the starting hero is chosen: their captured deck is every ally, Item, Mount and Artifact attachment of their deck and every hero but the starting hero, shuffled, with one of those heroes (chosen with the game's seed) put on top; the starting hero gets 2 resources and the player's threat is set to its threat cost; a hero's permanent boons wait for the campaign card's Setup", read: [] }),
  EngageSelfWithPicked: () => ({ text: "this enemy engages the player the last pick chose, leaving any other engagement, and keeps it with no engagement check", read: [] }),
  CaptureAttachments: () => ({ text: "each attachment attached to the defending character is captured underneath the attacking enemy (an encounter attachment too, rescued to the encounter discard pile)", read: [] }),
  CapturePicked: () => ({ text: "the card picked before the last pick, an ally the acting player controls, is captured from play underneath the card the last pick chose (nothing when the earlier pick found no ally)", read: [] }),
  DiscardCapturedTop: (i, ctx) => ({
    text: `${i.own === true ? "the acting player" : "each player sharing the staging area, in turn,"} discards ${i.amount == null ? "the top card" : `the top ${amt(i.amount, ctx)} cards`} of their captured deck to their discard pile${i.raiseByCost === true ? " and raises their threat by its printed resource cost (a hero counts 0)" : ""}; a player with no card to discard discards none (fewer when the deck is shorter)`,
    read: ["raiseByCost", "own", "amount"],
  }),
  CaptureLowestThreatHero: () => ({ text: "the acting player's hero in play with the lowest threat cost as it stands now, not the printed one (the player chooses among heroes that tie) is captured underneath this card: out of play and facedown, its attachments discarded, its tokens gone, its player's threat unchanged", read: [] }),
  RescueUnder: () => ({ text: "every card captured underneath this card is rescued at once, each to its owner (a hero into play, any other card into its owner's hand)", read: [] }),
  CaptureHeroesFromDeck: () => ({ text: "each player, the first player first, searches their captured deck for each hero and captures them underneath this card; the deck is shuffled after the search", read: [] }),
  RescueRandomUnder: (i) => ({ text: `one card captured underneath this card, chosen at random, is rescued (nothing happens with none under it)${i.raiseByCost === true ? "; then each player sharing the staging area this card lies in (every player while the areas are not separate) raises their threat by that card's printed cost (a hero counts 0)" : ""}`, read: ["raiseByCost"] }),
  CaptureFromHand: (i, ctx) => ({ text: `the acting player captures ${amt(i.amount, ctx)} random cards of their hand (fewer when the hand is smaller) underneath ${i.under === "self" ? "this card" : i.under === "attacker" ? "the attacking enemy" : i.under === "currentQuest" ? "the current quest card of their area (the side quest that is current, else the stage their area is at)" : str(i.under)}${i.under === "self" ? "" : "; every card in play hears that a card effect captured a card"}`, read: ["amount", "under"] }),
  DiscardRescuedExceptItems: () => ({ text: "each card the last rescue returned goes to its owner's discard pile unless it is an Item attachment (a hero the rescue put into play is discarded too: the card's own text wins over the rescue rule)", read: [] }),
  DiscardCapturedUnder: (i) => ({ text: `this card discards each card captured underneath it, each to its owner's discard pile (a hero there is dead)${typeof i.threat === "number" ? `, and each player raises their threat by ${i.threat} for each of their own characters (heroes and allies) so discarded` : ""}`, read: ["threat"] }),
  SetAsideCapturedBoons: () => ({ text: "Campaign Setup: the permanent boons attached to heroes in a captured deck are set aside, still the hero's; they are attached again when the hero is put into play", read: [] }),
  AttachHeroBoons: () => ({ text: "campaign mode: each permanent boon set aside for the hero that just entered play is attached to it, in the order they were set aside", read: [] }),
  RecordStolenCards: () => ({ text: "Resolution, for each player: the unique cards still in their captured deck are recorded as stolen in the Campaign Log, and the campaign refuses them in that player's deck for the rest of the campaign (a recorded hero is not refused)", read: [] }),
  InEveryArea: () => ({ text: "(marker) this card is considered to be in each player's staging area: while the stages are separate it is in every seat's area, one card with one set of tokens and one pile of captured cards", read: [] }),
  ChooseBoonToHand: (i) => ({ text: `in order from the first player, each player may choose one of the boons with codes ${(Array.isArray(i.codes) ? i.codes : []).map(str).join(", ")} that are still set aside and add it to their hand, and it joins the Campaign Pool (a boon taken is not offered again)`, read: ["codes", "seat"] }),
};

export const CAPTURED_CONDITIONS: ConditionTemplates = {
  captured: (c) => ({
    text: c.is === "noneUnderSelf" ? "no card is captured underneath this card" : c.is === "noneUnderAttacker" ? "no card is captured underneath the attacking enemy" : c.is === "someUnderSelf" ? "a card is captured underneath this card" : c.is === "heroCaptured" ? "a hero of any player is captured (in a captured deck or underneath a card)" : c.is === "deckNotEmpty" ? "the acting player's captured deck holds a card" : "the Interrogation that resolved found a captured deck with no card to discard (at least 1 player discarded none)",
    read: ["is"],
  }),
};

export const CAPTURED_SAMPLES: Samples = {
  Capture: [{ verb: "Capture", amount: 7 }],
  CaptureFromDeck: [{ verb: "CaptureFromDeck", amount: 2, end: "top", under: "self" }, { verb: "CaptureFromDeck", amount: 5, end: "bottom", under: { code: "10175" }, who: "eachSeat" }],
  CaptureInsteadOfDamage: [{ verb: "CaptureInsteadOfDamage" }],
  PutCapturedIntoPlay: [{ verb: "PutCapturedIntoPlay" }],
  PrepareCapturedDeck: [{ verb: "PrepareCapturedDeck" }],
  EngageSelfWithPicked: [{ verb: "EngageSelfWithPicked" }],
  CaptureAttachments: [{ verb: "CaptureAttachments" }],
  CapturePicked: [{ verb: "CapturePicked" }],
  DiscardCapturedTop: [{ verb: "DiscardCapturedTop", raiseByCost: true }, { verb: "DiscardCapturedTop", own: true, amount: 2 }],
  CaptureHeroesFromDeck: [{ verb: "CaptureHeroesFromDeck" }],
  CaptureLowestThreatHero: [{ verb: "CaptureLowestThreatHero" }],
  RescueUnder: [{ verb: "RescueUnder" }],
  RescueRandomUnder: [{ verb: "RescueRandomUnder", raiseByCost: true }],
  CaptureFromHand: [{ verb: "CaptureFromHand", amount: 3, under: "attacker" }, { verb: "CaptureFromHand", amount: 1, under: "self" }, { verb: "CaptureFromHand", amount: { x: true }, under: "currentQuest" }],
  DiscardRescuedExceptItems: [{ verb: "DiscardRescuedExceptItems" }],
  DiscardCapturedUnder: [{ verb: "DiscardCapturedUnder", threat: 3 }],
  SetAsideCapturedBoons: [{ verb: "SetAsideCapturedBoons" }],
  AttachHeroBoons: [{ verb: "AttachHeroBoons" }],
  RecordStolenCards: [{ verb: "RecordStolenCards" }],
  InEveryArea: [{ verb: "InEveryArea" }],
  ChooseBoonToHand: [{ verb: "ChooseBoonToHand", codes: ["10176", "10177"] }],
};

export const CAPTURED_CONDITION_SAMPLES: Samples = {
  captured: [{ kind: "captured", is: "noneUnderSelf" }, { kind: "captured", is: "someUnderSelf" }, { kind: "captured", is: "noneUnderAttacker" }, { kind: "captured", is: "someoneEmpty" }],
};
