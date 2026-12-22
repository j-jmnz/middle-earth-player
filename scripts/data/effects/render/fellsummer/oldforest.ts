// The words for what oldforest adds (src/catalog/families/fellsummer/oldforest.ts and names/oldforest.ts). `TEMPLATES` and `SAMPLES` are by verb; `CONDITIONS`, `AMOUNTS` and `PICKS` by the name a `fell` condition, amount or pick holds. fellsummer/index.ts gathers them.
import type { FellWords } from "./kit.ts";

export const WORDS: FellWords = {
  templates: {
    OldforestEnemyLocations: () => ({ text: "every location of the Secrets of the Old Forest set also has the enemy card type (engagement cost 50, Attack equal to its Threat, 0 Defense), and damage dealt to it is placed as progress", read: [] }),
    OldforestGainsAttachedText: (i) => ({ text: `this card has the ability text of each ${String(i.trait)} card attached to it, once per copy, beside its own`, read: ["trait"] }),
    OldforestAttachExplored: (i) => ({ text: `the card the event is about, now in the encounter discard pile, is attached to ${String(i.to)}, wherever it lies; with ${String(i.advanceAt)} or more attachments there the stage advances`, read: ["to", "advanceAt"] }),
    OldforestHoldAlly: () => ({ text: "the ally picked leaves play and lies facedown under this card, its tokens and attachments gone", read: [] }),
    OldforestReturnAllies: (i) => ({ text: i.discard === true ? "each card facedown under this card goes to its owner's discard pile" : "each card facedown under this card enters its owner's play area faceup and exhausted (the first player's when no player owns it)", read: ["discard"] }),
    OldforestActiveAttacks: () => ({ text: "the active location, when it is also an enemy, makes an immediate attack against the first player, dealt a shadow card of its own", read: [] }),
  },
  samples: {
    OldforestEnemyLocations: [{ verb: "OldforestEnemyLocations" }],
    OldforestGainsAttachedText: [{ verb: "OldforestGainsAttachedText", trait: "Forest" }],
    OldforestAttachExplored: [{ verb: "OldforestAttachExplored", to: "Grey Lady Poplar", advanceAt: 2 }],
    OldforestHoldAlly: [{ verb: "OldforestHoldAlly" }],
    OldforestReturnAllies: [{ verb: "OldforestReturnAllies" }, { verb: "OldforestReturnAllies", discard: true }],
    OldforestActiveAttacks: [{ verb: "OldforestActiveAttacks" }],
  },
  conditions: {},
  conditionSamples: [],
  amounts: {},
  picks: { oldforestLocation: "location-type", oldforestNotActive: "non-active" },
  pickSamples: [{ type: "enemy", control: "any", fell: "oldforestLocation" }, { type: "location", control: "any", fell: "oldforestNotActive" }],
};
