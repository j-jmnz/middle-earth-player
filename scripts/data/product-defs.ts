import type { PublisherId } from "../../src/catalog/publishers.ts";

// The Hall of Beorn products (boxes) the pipeline builds cards or scenarios from, and what derives from them: the saga reprints, the
// packs' campaigns. The campaigns that use them are in campaign-defs.ts.

// A saga box's reprint of RingsDB's adventure packs (MEC109, MEC112, MEC113): Hall of Beorn's card set of it, the catalog pack code its printings carry
// (Hall of Beorn's slug suffix; the only invented code), and the cardgame.tools product its scans are filed under.
// `keepsRingsDb`: a deck-legal player card of the twin packs keeps its RingsDB record and takes only the reprint's printing (The Two Towers and The Return of the King: the pool
// lines and the effect records of the twins' player cards are numbered from that text; the Fellowship's reprint takes Hall of Beorn's facts, as it always has).
export type ReprintDef = { set: string; pack: string; product: string; keepsRingsDb?: boolean };

const FELLOWSHIP_REPRINT: ReprintDef = { set: "The Fellowship of the Ring", pack: "TFotR", product: "MEC109" };
const TWO_TOWERS_REPRINT: ReprintDef = { set: "The Two Towers", pack: "TTwT", product: "MEC112", keepsRingsDb: true };
const RETURN_REPRINT: ReprintDef = { set: "The Return of the King", pack: "TRotK", product: "MEC113", keepsRingsDb: true };

// A Hall of Beorn product (a box) the pipeline builds cards or scenarios from: the one table every other site derives from.
export type ProductDef = {
  // The Hall of Beorn product / CardSet name.
  name: string;
  // A fan-made product names its publisher's id (a key of FAN_MADE_PUBLISHERS, src/catalog/publishers.ts); the build writes it as `origin` on the box's cards and scenarios
  // (normalize/origin.ts). Absent on an official product.
  publisher?: PublisherId;
  // The RingsDB packs the box's cards are printed in: the Fellowship box is the MEC109 printing (TFotR), the others are RingsDB packs.
  packs: readonly string[];
  // The campaign whose generated effects file (src/effects/generated/<id>.ts) holds the box's cards: the Oath is in two
  // campaigns, and its records live once, with the box it is printed in.
  // A product whose scenario is not built (a player-cards-only pack of A Long-extended Party) has none: its cards belong to no campaign until it is.
  home: string | null;
  // The box's scenario is not built: only its player cards are, the DragnCards rows that RingsDB lists in the product's pack (normalize/fan-made/alep-cards.ts), so no
  // encounter or quest card is built and no scenario is demanded of Hall of Beorn's list. The scenario's phase removes the flag, with the product's `home`.
  playerCardsOnly?: boolean;
  // Where a scenario's piles come from. "dragncards": the Q0C load list, with the quest card's Setup text as the check
  // (phase 8d). "setup": Hall of Beorn's counts lead and the printed Setup text places them (DragnCards has no such deck).
  load: "dragncards" | "setup";
  // The Easy Mode sheet (easy-mode.core-set) lists what Easy removes from this box's encounter sets.
  easySheet: boolean;
  // The RingsDB twin pack Hall of Beorn's cards are paired with, which is also the pack name DragnCards gives them (the
  // Fellowship boxes). null: the box's cards come from Hall of Beorn alone, stamped with packs[0].
  twinPack: string | null;
  // The saga box that reprints this product's cards as one box (a twin pack's `reprint`): its Hall of Beorn card set and its catalog pack. The
  // Fellowship box (MEC109) reprints The Black Riders and The Road Darkens, The Two Towers (MEC112) The Treason of Saruman and The Land of Shadow, The Return of
  // the King (MEC113) The Flame of the West and The Mountain of Fire.
  // The reprint's card takes its twin's code, and the twins pair within their own reprint set (a title in both boxes must not cross).
  reprint?: ReprintDef;
  // The product is a campaign expansion: it prints a campaign's campaign cards, boons and burdens, and no scenario of its own (the
  // Dream-chaser and Ered Mithrin Campaign Expansions). The scan scope takes every card it prints, and a Hall of Beorn Treasure row of it is a campaign treasure.
  campaignExpansion?: boolean;
  // Hall of Beorn lists some keywords of the box's cards as text only, so the keyword sentences that open a line of the scan-read ledger
  // are keywords the card has (scripts/data/normalize/printed.ts).
  ledgerKeywords?: boolean;
  // The cards a scenario's campaign card Resolution names that the campaign deals are its boons, burdens and treasures: any other name in it is a count or a
  // condition ("If there are 3 or more resources on Urdug", "Hrogar's Hill"). Dream-chaser's Resolution names are cut at its XP list instead.
  campaignCardRewards?: boolean;
  // DragnCards files each side of a double-sided card of the box as a row of its own (the Dream-chaser boxes): addDragnBacks and dragnRowOf
  // read the two rows as one card.
  sidedDragnRows?: boolean;
  // Each scenario starts with the first player's saga hero, which the load list names in player 1's play area (The Two Towers and The Return of the King: ☺ Aragorn, or the Ring-bearer
  // and The One Ring): recorded as ScenarioData.sagaStart. The Fellowship's Ring-bearer attachments are the campaign's `prelude` instead.
  sagaStart?: boolean;
  // The product reprints cards of the Adventure Packs with a Campaign Mode only or Upgraded side (the Dream-chaser Campaign Expansion): a campaign
  // game deals the reprint (scripts/data/normalize/reprints.ts).
  campaignReprints?: boolean;
  // The product's name in Hall of Beorn's Scenarios.json where it differs from its card set's name (Angmar Awakened's Treachery of Rhudaur: the card set is "The Treachery of Rhudaur"):
  // the sync snapshots the scenario files of a campaign's products by it, and the campaign index counts them by it.
  scenarioProduct?: string;
  // Hall of Beorn lists more than one scenario under the product (the year 2014 holds The Old Forest and Fog on the Barrow-downs): only the one with this title is the product's.
  scenarioTitle?: string;
};

// The campaign expansions, which campaign-defs.ts names again as products of their campaigns.
export const DCCE = "Dream-chaser Campaign Expansion";
export const EMCE = "Ered Mithrin Campaign Expansion";
export const AACE = "Angmar Awakened Campaign Expansion";

export const PRODUCTS: readonly ProductDef[] = [
  { name: "The Black Riders", packs: ["TFotR"], home: "fellowship-of-the-ring", load: "dragncards", easySheet: false, twinPack: "TBR", reprint: FELLOWSHIP_REPRINT },
  { name: "The Road Darkens", packs: ["TFotR"], home: "fellowship-of-the-ring", load: "dragncards", easySheet: false, twinPack: "TRD", reprint: FELLOWSHIP_REPRINT },
  // The Two Towers: The Treason of Saruman and The Land of Shadow are the base cards (RingsDB 2015), the MEC112 box (2023) their reprint.
  { name: "The Treason of Saruman", packs: ["TTwT"], home: "the-two-towers", load: "dragncards", easySheet: false, twinPack: "ToS", reprint: TWO_TOWERS_REPRINT, sagaStart: true, campaignCardRewards: true },
  { name: "The Land of Shadow", packs: ["TTwT"], home: "the-two-towers", load: "dragncards", easySheet: false, twinPack: "LoS", reprint: TWO_TOWERS_REPRINT, sagaStart: true, campaignCardRewards: true },
  // The Return of the King: The Flame of the West and The Mountain of Fire are the base cards (RingsDB 2015 and 2016), the MEC113 box (2024) their reprint.
  { name: "The Flame of the West", packs: ["TRotK"], home: "the-return-of-the-king", load: "dragncards", easySheet: false, twinPack: "FotW", reprint: RETURN_REPRINT, sagaStart: true, campaignCardRewards: true },
  { name: "The Mountain of Fire", packs: ["TRotK"], home: "the-return-of-the-king", load: "dragncards", easySheet: false, twinPack: "MoF", reprint: RETURN_REPRINT, sagaStart: true, campaignCardRewards: true },
  { name: "Revised Core Set", packs: ["RevCore"], home: "mirkwood-paths", load: "setup", easySheet: true, twinPack: null },
  // Shadows of Mirkwood: the six Adventure Packs, whose encounter and quest cards are Hall of Beorn's alone (RingsDB carries their player cards).
  { name: "The Hunt for Gollum", packs: ["HfG"], home: "shadows-of-mirkwood", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Conflict at the Carrock", packs: ["CatC"], home: "shadows-of-mirkwood", load: "dragncards", easySheet: false, twinPack: null },
  { name: "A Journey to Rhosgobel", packs: ["JtR"], home: "shadows-of-mirkwood", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Hills of Emyn Muil", packs: ["HoEM"], home: "shadows-of-mirkwood", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Dead Marshes", packs: ["TDM"], home: "shadows-of-mirkwood", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Return to Mirkwood", packs: ["RtM"], home: "shadows-of-mirkwood", load: "dragncards", easySheet: false, twinPack: null },
  // Dwarrowdelf: the Khazad-dûm deluxe expansion (three scenarios) and the six Adventure Packs, whose cards are Hall of Beorn's alone like the first cycle's.
  { name: "Khazad-dûm", packs: ["KD"], home: "dwarrowdelf", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Redhorn Gate", packs: ["TRG"], home: "dwarrowdelf", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Road to Rivendell", packs: ["RtR"], home: "dwarrowdelf", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Watcher in the Water", packs: ["WitW"], home: "dwarrowdelf", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Long Dark", packs: ["TLD"], home: "dwarrowdelf", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Foundations of Stone", packs: ["FoS"], home: "dwarrowdelf", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Shadow and Flame", packs: ["SaF"], home: "dwarrowdelf", load: "dragncards", easySheet: false, twinPack: null },
  // The Hobbit: the two saga boxes (RingsDB's cycle 40), three scenarios each. Hall of Beorn names the products "The Hobbit: ..."; the packs are RingsDB's OHaUH and OtD, which carry the player cards, and the encounter and quest cards are Hall of Beorn's.
  { name: "The Hobbit: Over Hill and Under Hill", packs: ["OHaUH"], home: "the-hobbit", load: "dragncards", easySheet: false, twinPack: null, sagaStart: true },
  { name: "The Hobbit: On the Doorstep", packs: ["OtD"], home: "the-hobbit", load: "dragncards", easySheet: false, twinPack: null, sagaStart: true },
  // Against the Shadow: the Heirs of Númenor deluxe expansion (three scenarios) and the six Adventure Packs, whose scenario and encounter cards are Hall of Beorn's like the earlier cycles'.
  { name: "Heirs of Númenor", packs: ["HoN"], home: "against-the-shadow", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Steward's Fear", packs: ["TSF"], home: "against-the-shadow", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Drúadan Forest", packs: ["TDF"], home: "against-the-shadow", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Encounter at Amon Dîn", packs: ["EaAD"], home: "against-the-shadow", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Assault on Osgiliath", packs: ["AoO"], home: "against-the-shadow", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Blood of Gondor", packs: ["BoG"], home: "against-the-shadow", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Morgul Vale", packs: ["TMV"], home: "against-the-shadow", load: "dragncards", easySheet: false, twinPack: null },
  // The Ring-maker: the Voice of Isengard deluxe expansion (three scenarios) and the six Adventure Packs, whose scenario and encounter cards are Hall of Beorn's like the earlier cycles'.
  { name: "The Voice of Isengard", packs: ["VoI"], home: "the-ring-maker", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Dunland Trap", packs: ["TDT"], home: "the-ring-maker", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Three Trials", packs: ["TTT"], home: "the-ring-maker", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Trouble in Tharbad", packs: ["TiT"], home: "the-ring-maker", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Nîn-in-Eilph", packs: ["NiE"], home: "the-ring-maker", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Celebrimbor's Secret", packs: ["CS"], home: "the-ring-maker", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Antlered Crown", packs: ["TAC"], home: "the-ring-maker", load: "dragncards", easySheet: false, twinPack: null },
  // Haradrim (The Sands of Harad and its six Adventure Packs) and Vengeance of Mordor (A Shadow in the East and its six Adventure Packs): Hall of Beorn's scenario and encounter cards, like the earlier cycles'.
  { name: "The Sands of Harad", packs: ["TSoH"], home: "haradrim", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Mûmakil", packs: ["M"], home: "haradrim", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Race Across Harad", packs: ["RAH"], home: "haradrim", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Beneath the Sands", packs: ["BtS"], home: "haradrim", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Black Serpent", packs: ["TBS"], home: "haradrim", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Dungeons of Cirith Gurat", packs: ["DoCG"], home: "haradrim", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Crossings of Poros", packs: ["CoP"], home: "haradrim", load: "dragncards", easySheet: false, twinPack: null },
  { name: "A Shadow in the East", packs: ["ASitE"], home: "vengeance-of-mordor", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Wrath and Ruin", packs: ["WaR"], home: "vengeance-of-mordor", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The City of Ulfast", packs: ["TCoU"], home: "vengeance-of-mordor", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Challenge of the Wainriders", packs: ["CotW"], home: "vengeance-of-mordor", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Under the Ash Mountains", packs: ["UtAM"], home: "vengeance-of-mordor", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Land of Sorrow", packs: ["TLoS"], home: "vengeance-of-mordor", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Fortress of Nurn", packs: ["TFoN"], home: "vengeance-of-mordor", load: "dragncards", easySheet: false, twinPack: null },
  // Standalone scenarios: each official scenario printed on its own, Hall of Beorn's cards of it alone. Hall of Beorn lists the event scenarios of 2011 to 2017 under the year (`scenarioProduct`).
  { name: "The Massing at Osgiliath", packs: ["TMaO"], home: "standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, scenarioProduct: "2011" },
  { name: "The Battle of Lake-town", packs: ["TBoLT"], home: "standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, scenarioProduct: "2012" },
  { name: "The Stone of Erech", packs: ["TSoE"], home: "standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, scenarioProduct: "2013" },
  { name: "The Old Forest", packs: ["TOF"], home: "standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, scenarioProduct: "2014", scenarioTitle: "The Old Forest" },
  { name: "Fog on the Barrow-downs", packs: ["FotBd"], home: "standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, scenarioProduct: "2014", scenarioTitle: "Fog on the Barrow-downs" },
  { name: "The Ruins of Belegost", packs: ["TRoB"], home: "standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, scenarioProduct: "2015", scenarioTitle: "The Ruins of Belegost" },
  { name: "Murder at the Prancing Pony", packs: ["MatPP"], home: "standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, scenarioProduct: "2015", scenarioTitle: "Murder at the Prancing Pony" },
  { name: "The Siege of Annúminas", packs: ["TSoA"], home: "standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, scenarioProduct: "2016", scenarioTitle: "The Siege of Annúminas" },
  { name: "Attack on Dol Guldur", packs: ["AoDG"], home: "standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, scenarioProduct: "2017", scenarioTitle: "Attack on Dol Guldur" },
  { name: "The Wizard's Quest", packs: ["TWQ"], home: "standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Woodland Realm", packs: ["TWR"], home: "standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Mines of Moria", packs: ["TMoM"], home: "standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null },
  { name: "Escape from Khazad-dûm", packs: ["EfKD"], home: "standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null },
  { name: "The Hunt for the Dreadnaught", packs: ["THftD"], home: "standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true, sidedDragnRows: true },
  { name: "The Dark of Mirkwood", packs: ["TDoM"], home: "the-dark-of-mirkwood", load: "setup", easySheet: false, twinPack: null },
  // Dream-chaser: The Grey Havens and the six Adventure Packs are the base cards, the Campaign Expansion (MEC111, 2023) the campaign.
  { name: "The Grey Havens", packs: ["TGH"], home: "dream-chaser", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true, sidedDragnRows: true },
  { name: "Flight of the Stormcaller", packs: ["FotS"], home: "dream-chaser", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true, sidedDragnRows: true },
  { name: "The Thing in the Depths", packs: ["TitD"], home: "dream-chaser", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true, sidedDragnRows: true },
  { name: "Temple of the Deceived", packs: ["TotD"], home: "dream-chaser", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true, sidedDragnRows: true },
  { name: "The Drowned Ruins", packs: ["DR"], home: "dream-chaser", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true, sidedDragnRows: true },
  { name: "A Storm on Cobas Haven", packs: ["SoCH"], home: "dream-chaser", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true, sidedDragnRows: true },
  { name: "The City of Corsairs", packs: ["CoC"], home: "dream-chaser", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true, sidedDragnRows: true },
  { name: DCCE, packs: ["DCCE"], home: "dream-chaser", load: "dragncards", easySheet: false, twinPack: null, campaignExpansion: true, ledgerKeywords: true, sidedDragnRows: true, campaignReprints: true },
  // Ered Mithrin: The Wilds of Rhovanion and the six Adventure Packs are the base cards, the Campaign Expansion (MEC115, 2024) the campaign.
  { name: "The Wilds of Rhovanion", packs: ["TWoR"], home: "ered-mithrin", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "The Withered Heath", packs: ["TWH"], home: "ered-mithrin", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "Roam Across Rhovanion", packs: ["RAR"], home: "ered-mithrin", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "Fire in the Night", packs: ["FitN"], home: "ered-mithrin", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "The Ghost of Framsburg", packs: ["TGoF"], home: "ered-mithrin", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "Mount Gundabad", packs: ["MG"], home: "ered-mithrin", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "The Fate of Wilderland", packs: ["TFoW"], home: "ered-mithrin", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: EMCE, packs: ["EMCE"], home: "ered-mithrin", load: "dragncards", easySheet: false, twinPack: null, campaignExpansion: true, campaignCardRewards: true, ledgerKeywords: true },
  // Angmar Awakened: The Lost Realm and the six Adventure Packs of the cycle are the base cards, the Campaign Expansion (MEC108) the campaign.
  { name: "The Lost Realm", packs: ["TLR"], home: "angmar-awakened", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "The Wastes of Eriador", packs: ["WoE"], home: "angmar-awakened", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "Escape from Mount Gram", packs: ["EfMG"], home: "angmar-awakened", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "Across the Ettenmoors", packs: ["AtE"], home: "angmar-awakened", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "The Treachery of Rhudaur", packs: ["ToR"], home: "angmar-awakened", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true, scenarioProduct: "Treachery of Rhudaur" },
  { name: "The Battle of Carn Dûm", packs: ["BoCD"], home: "angmar-awakened", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "The Dread Realm", packs: ["TDR"], home: "angmar-awakened", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: AACE, packs: ["AACE"], home: "angmar-awakened", load: "dragncards", easySheet: false, twinPack: null, campaignExpansion: true, campaignCardRewards: true, ledgerKeywords: true },
  // Oaths of the Rohirrim (A Long-extended Party, fan-made): Children of Eorl is the first box, three scenarios. Hall of Beorn's bulk exports hold none of its cards; the player cards are RingsDB's pack CoE and the
  // encounter and quest cards come from the DragnCards `alep` set table (scripts/data/normalize/fan-made/alep-cards.ts). The six Adventure Packs follow, one scenario each.
  { name: "Children of Eorl", publisher: "alep", packs: ["CoE"], home: "oaths-of-the-rohirrim", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "The Aldburg Plot", publisher: "alep", packs: ["TAP"], home: "oaths-of-the-rohirrim", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "Fire on the Eastemnet", publisher: "alep", packs: ["FotE"], home: "oaths-of-the-rohirrim", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "The Gap of Rohan", publisher: "alep", packs: ["TGoR"], home: "oaths-of-the-rohirrim", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "The Glittering Caves", publisher: "alep", packs: ["TGC"], home: "oaths-of-the-rohirrim", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "Mustering of the Rohirrim", publisher: "alep", packs: ["MotR"], home: "oaths-of-the-rohirrim", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "Blood in the Isen", publisher: "alep", packs: ["BitI"], home: "oaths-of-the-rohirrim", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  // ALeP's standalone scenarios, one box each (cycle alep-standalone-scenarios): the player cards are RingsDB's pack, the encounter and quest cards come from the DragnCards `alep` set table.
  { name: "The Scouring of the Shire", publisher: "alep", packs: ["TSotS"], home: "alep-standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true, sagaStart: true },
  { name: "The Nine are Abroad", publisher: "alep", packs: ["TNaA"], home: "alep-standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "The Siege of Erebor", publisher: "alep", packs: ["TSoEr"], home: "alep-standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "The Hobbit", publisher: "alep", packs: ["THo"], home: "alep-standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  { name: "The Mirror of Galadriel", publisher: "alep", packs: ["TMoG"], home: "alep-standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  // The second Mirror of Galadriel set: more modules for the same scenario (docs/scenarios/alep-standalone-scenarios.md, Data), the boons of its deck among them.
  { name: "The Mirror of Galadriel 2", publisher: "alep", packs: ["TMoG2"], home: "alep-standalone-scenarios", load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true },
  // The ALeP packs whose scenarios are not built (docs/scenarios/alep-player-cards.md): their player cards only, as RingsDB lists them.
  { name: "The Shire's Reckoning", publisher: "alep", packs: ["TSR"], home: null, load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true, playerCardsOnly: true },
  { name: "Strange News in Bree", publisher: "alep", packs: ["SNiB"], home: null, load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true, playerCardsOnly: true },
  { name: "Fangs in the Dark", publisher: "alep", packs: ["FitD"], home: null, load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true, playerCardsOnly: true },
  { name: "The Brandywine Pursuit", publisher: "alep", packs: ["TBP"], home: null, load: "dragncards", easySheet: false, twinPack: null, ledgerKeywords: true, playerCardsOnly: true },
];

// Every saga box's reprint, once each, in campaign order.
export const REPRINTS: readonly ReprintDef[] = [...new Map(PRODUCTS.flatMap((product) => (product.reprint ? [[product.reprint.set, product.reprint] as const] : []))).values()];
// The catalog pack codes of the reprints (TFotR, TTwT): printings that are not RingsDB packs.
export const REPRINT_PACKS: ReadonlySet<string> = new Set(REPRINTS.map((reprint) => reprint.pack));

// The catalog's `cards.campaign_id`: the campaign a pack's cards belong to. A product with a twin pack (the Fellowship boxes, whose
// MEC109 printing is not a catalog pack) is tagged through that pack; the others through their own packs. Derived from PRODUCTS.
export const PACK_CAMPAIGN: ReadonlyMap<string, string> = new Map(
  PRODUCTS.flatMap((product) => (product.home === null ? [] : (product.twinPack ? [product.twinPack] : product.packs).map((pack): [string, string] => [pack, product.home as string]))),
);

// A product the table does not hold is a build error, never an empty default.
export function productOf(name: string): ProductDef {
  const product = PRODUCTS.find((item) => item.name === name);
  if (!product) throw new Error(`campaign-defs: no product "${name}" in PRODUCTS (scripts/data/product-defs.ts)`);
  return product;
}

// The packs of every product: the printings whose boons and burdens a built campaign deals.
export const PRODUCT_PACKS: ReadonlySet<string> = new Set(PRODUCTS.flatMap((product) => product.packs));
