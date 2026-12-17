// The pieces the ALeP player cards add that a card line needs said in words (src/catalog/families/shire.ts, fellsummer.ts, costs.ts): the attached Song event, the guarded attachment from the collection, Saruman's Action, an attachment moved to an encounter card, and the Fell Summer conditions: templates and samples.
import { type ConditionTemplates, type Samples, type Templates } from "./family-kit.ts";
import { str } from "./kit.ts";

export const ALEP_TEMPLATES: Templates = {
  GrantTurncoat: () => ({ text: "while this card is attached to an enemy, that enemy turns coat (alep.turncoat-enemies): it loses indestructible and the enemy card type, gains the ally card type with Willpower equal to its Threat, loses its tokens, and is an ally under the control of the player who controls this card (it is an enemy engaged with that player again when this card stops granting it)", read: [] }),
  AttachSubjectEvent: () => ({ text: "the event card the answered event is about, once it lies in the discard pile, is attached to the card picked last: it counts as a Song attachment with a blank text box while it stays attached (nothing happens when it is not in the discard pile or nothing was picked)", read: [] }),
  TakeGuardedFromCollection: () => ({ text: "the acting player chooses an attachment with the Guarded (X) keyword from their collection (the card table here) and sets it aside as the picked card; the steps after it attach it ignoring the Guarded (X) keyword (nothing happens with none)", read: [] }),
  EngagePickedSetAside: () => ({ text: "the picked card, set aside, is put into play engaged with the acting player, as an enemy that enters play engaged is", read: [] }),
  AttachPickedToSource: () => ({ text: "the picked attachment, from its owner's hand, is attached to this card in play, ignoring eligibility (host Traits and resource icons) and the Guarded (X) keyword", read: [] }),
  IncreaseDamageDealt: (i) => ({ text: `the card the answered damage event is about takes ${str(i.amount)} more damage, placed at once with no new event (the Response is offered once for a damage; the increase counts before Toughness, so it is ${str(i.amount)} more in all)`, read: ["amount"] }),
  Reattach: (i) => ({ text: `${i.card === "picked" ? "the attachment picked last" : "this attachment"} moves to another card than its current host that it may be attached to${i.to === "encounterCard" ? ": an enemy, a location or an objective" : ""}, chosen by the acting player (it stays where it is when no other card can take it)`, read: ["card", "to"] }),
};

export const ALEP_SAMPLES: Samples = {
  GrantTurncoat: [{ verb: "GrantTurncoat" }],
  AttachSubjectEvent: [{ verb: "AttachSubjectEvent" }],
  TakeGuardedFromCollection: [{ verb: "TakeGuardedFromCollection" }],
  EngagePickedSetAside: [{ verb: "EngagePickedSetAside" }],
  AttachPickedToSource: [{ verb: "AttachPickedToSource" }],
  IncreaseDamageDealt: [{ verb: "IncreaseDamageDealt", amount: 1 }],
  Reattach: [{ verb: "Reattach" }, { verb: "Reattach", card: "picked", to: "encounterCard" }],
};

export const ALEP_CONDITIONS: ConditionTemplates = {
  fellAttributeRoom: (c) => ({ text: `this card holds fewer ${str(c.stat)} attribute tokens than the most of one kind it may have`, read: ["stat"] }),
  fellMainQuestLeft: (c) => ({ text: `the main quest card has at least ${str(c.min)} quest point${c.min === 1 ? "" : "s"} left (quest points minus the progress on it)`, read: ["min"] }),
  fellUnderLimit: () => ({ text: "fewer copies of this card's title are attached than characters with the trait its limit names are in play", read: [] }),
  fellActiveThreat: (c) => ({ text: `an active location is in play and its Threat is at least ${str(c.min)}`, read: ["min"] }),
  fellGiftedAttach: () => ({ text: "the attachment the answered event attached went on a host that was ineligible only by Traits or resource icons", read: [] }),
  fellOtherControlsSubject: () => ({ text: "the card the answered event is about is controlled by a player other than this card's controller", read: [] }),
};

export const ALEP_CONDITION_SAMPLES: Samples = {
  fellAttributeRoom: [{ kind: "fellAttributeRoom", stat: "attack" }],
  fellMainQuestLeft: [{ kind: "fellMainQuestLeft", min: 2 }],
  fellUnderLimit: [{ kind: "fellUnderLimit" }],
  fellActiveThreat: [{ kind: "fellActiveThreat", min: 4 }],
  fellGiftedAttach: [{ kind: "fellGiftedAttach" }],
  fellOtherControlsSubject: [{ kind: "fellOtherControlsSubject" }],
};
