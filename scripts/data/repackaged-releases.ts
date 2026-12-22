// The repackaged products of the card game (2022 to 2024) in the order they came out, for the repackaged path of a progression (scripts/data/progression.ts). The dates are the US releases of
// Hall of Gondor's list (https://hallofgondor.com/release-dates/); RingsDB dates these packs by when it added them, so its `available` is not read for this path.
// A box reprints cards or quests of earlier products, which it names as scripts/data/product-defs.ts does: the pipeline keeps the first printing's pack, so a step's packs are those products'.
export type RepackagedRelease = {
  name: string;
  released: string;
  // The step the box's quests make; absent for a box of player cards alone (a Starter Deck, a Hero Expansion), whose cards join the pool at the next step no player can leave out.
  step?: { id: string; name: string };
  // The products whose quests the box holds, in printed order.
  questsOf: readonly string[];
  // The products whose player cards the box holds.
  cardsOf: readonly string[];
  // The packs of player cards that are the box's own (a Starter Deck).
  packs?: readonly string[];
};

const ANGMAR = ["The Lost Realm", "The Wastes of Eriador", "Escape from Mount Gram", "Across the Ettenmoors", "The Treachery of Rhudaur", "The Battle of Carn Dûm", "The Dread Realm"];
const DREAM_CHASER = ["The Grey Havens", "Flight of the Stormcaller", "The Thing in the Depths", "Temple of the Deceived", "The Drowned Ruins", "A Storm on Cobas Haven", "The City of Corsairs"];
const ERED_MITHRIN = ["The Wilds of Rhovanion", "The Withered Heath", "Roam Across Rhovanion", "Fire in the Night", "The Ghost of Framsburg", "Mount Gundabad", "The Fate of Wilderland"];

const saga = (name: string, released: string, boxes: readonly string[], id: string): RepackagedRelease => ({ name, released, step: { id, name }, questsOf: boxes, cardsOf: boxes });
const cycle = (name: string, id: string, products: readonly string[], heroes: string, campaign: string): RepackagedRelease[] => [
  { name: `${name} Hero Expansion`, released: heroes, questsOf: [], cardsOf: products },
  { name: `${name} Campaign Expansion`, released: campaign, step: { id, name }, questsOf: products, cardsOf: [] },
];

export const REPACKAGED_RELEASES: readonly RepackagedRelease[] = [
  { name: "Revised Core Set", released: "2022-01-28", step: { id: "revised-core-set", name: "Revised Core Set" }, questsOf: ["Revised Core Set"], cardsOf: ["Revised Core Set"] },
  { name: "The Dark of Mirkwood", released: "2022-02-25", step: { id: "the-dark-of-mirkwood", name: "The Dark of Mirkwood" }, questsOf: ["The Dark of Mirkwood"], cardsOf: ["The Dark of Mirkwood"] },
  { name: "Starter Decks", released: "2022-03-11", questsOf: [], cardsOf: [], packs: ["DoD", "EoL", "DoG", "RoR"] },
  ...cycle("Angmar Awakened", "angmar-awakened", ANGMAR, "2022-06-17", "2022-08-19"),
  saga("The Fellowship of the Ring", "2022-10-14", ["The Black Riders", "The Road Darkens"], "the-fellowship-of-the-ring"),
  ...cycle("Dream-chaser", "dream-chaser", DREAM_CHASER, "2023-06-02", "2023-07-07"),
  saga("The Two Towers", "2023-10-06", ["The Treason of Saruman", "The Land of Shadow"], "the-two-towers"),
  ...cycle("Ered Mithrin", "ered-mithrin", ERED_MITHRIN, "2024-05-24", "2024-06-28"),
  saga("The Return of the King", "2024-10-10", ["The Flame of the West", "The Mountain of Fire"], "the-return-of-the-king"),
];
