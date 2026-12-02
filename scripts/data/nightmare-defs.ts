// The Nightmare decks (FFG's print-on-demand Nightmare packs), one row per Hall of Beorn card set. The user brought them into
// scope on 2026-10-30: every deck's cards are built for future use, and a built scenario with a deck of its own can be played on
// Nightmare (docs/scenarios/nightmare.md, Nightmare). No source names a stable code for a Nightmare card: Hall of Beorn reuses the codes of
// the cycle each deck belongs to (02002 is Ungoliant's Spawn and also The Hunt for Gollum's card 2), and RingsDB does not list
// them. A card's code is the deck's `prefix` and its two-digit collector number (900102 is Ungoliant's Spawn), so a row keeps its
// prefix forever: a new deck is appended, never inserted. `folder` is the deck's folder in the Nightmare proxies on Google Drive
// (sources/nightmare.ts), whose names carry their own spellings ("Encouter at Amon Dîn", "Belagaer"). `scenario` names the
// built scenario (data/scenarios/<id>.json) the deck is played with.
export type NightmareDeckDef = { set: string; prefix: string; folder: string; scenario?: string };

// Every card of a Nightmare deck is printed in this pack (data/cards/Nightmare.json); its number is the collector number.
export const NIGHTMARE_PACK = "Nightmare";

export const NIGHTMARE_DECKS: readonly NightmareDeckDef[] = [
  { set: "Passage Through Mirkwood Nightmare", prefix: "9001", folder: "01 - Nightmare Core Set & Shadows of Mirkwood/01 - Nightmare Core Set/01 - Passage through Mirkwood", scenario: "passage-through-mirkwood" },
  { set: "Journey Along the Anduin Nightmare", prefix: "9002", folder: "01 - Nightmare Core Set & Shadows of Mirkwood/01 - Nightmare Core Set/02 - Journey Along the Anduin", scenario: "journey-along-the-anduin" },
  { set: "Escape from Dol Guldur Nightmare", prefix: "9003", folder: "01 - Nightmare Core Set & Shadows of Mirkwood/01 - Nightmare Core Set/03 - Escape from Dol Guldur", scenario: "escape-from-dol-guldur" },
  { set: "The Hunt for Gollum Nightmare", prefix: "9004", folder: "01 - Nightmare Core Set & Shadows of Mirkwood/02 - Nightmare Shadows of Mirkwood/01 - The Hunt for Gollum", scenario: "the-hunt-for-gollum" },
  { set: "Conflict at the Carrock Nightmare", prefix: "9005", folder: "01 - Nightmare Core Set & Shadows of Mirkwood/02 - Nightmare Shadows of Mirkwood/02 - Conflict at Carrock", scenario: "conflict-at-the-carrock" },
  { set: "A Journey to Rhosgobel Nightmare", prefix: "9006", folder: "01 - Nightmare Core Set & Shadows of Mirkwood/02 - Nightmare Shadows of Mirkwood/03 - A Journey to Rhosgobel", scenario: "a-journey-to-rhosgobel" },
  { set: "The Hills of Emyn Muil Nightmare", prefix: "9007", folder: "01 - Nightmare Core Set & Shadows of Mirkwood/02 - Nightmare Shadows of Mirkwood/04 - The Hills of Emyn Muil", scenario: "the-hills-of-emyn-muil" },
  { set: "The Dead Marshes Nightmare", prefix: "9008", folder: "01 - Nightmare Core Set & Shadows of Mirkwood/02 - Nightmare Shadows of Mirkwood/05 - The Dead Marshes", scenario: "the-dead-marshes" },
  { set: "Return to Mirkwood Nightmare", prefix: "9009", folder: "01 - Nightmare Core Set & Shadows of Mirkwood/02 - Nightmare Shadows of Mirkwood/06 - Return to Mirkwood", scenario: "return-to-mirkwood" },
  { set: "Into the Pit Nightmare", prefix: "9010", folder: "02 - Nightmare Khazad Dûm & Dwarrowdelf/01 - Nightmare Khazad Dûm/01 - Into the Pit", scenario: "into-the-pit" },
  { set: "The Seventh Level Nightmare", prefix: "9011", folder: "02 - Nightmare Khazad Dûm & Dwarrowdelf/01 - Nightmare Khazad Dûm/02 - The Seventh Level", scenario: "the-seventh-level" },
  { set: "Flight from Moria Nightmare", prefix: "9012", folder: "02 - Nightmare Khazad Dûm & Dwarrowdelf/01 - Nightmare Khazad Dûm/03 - Flight from Moria", scenario: "flight-from-moria" },
  { set: "The Redhorn Gate Nightmare", prefix: "9013", folder: "02 - Nightmare Khazad Dûm & Dwarrowdelf/02 - Nightmare Dwarrowdelf/01 - The Redhorn Gate", scenario: "the-redhorn-gate" },
  { set: "Road to Rivendell Nightmare", prefix: "9014", folder: "02 - Nightmare Khazad Dûm & Dwarrowdelf/02 - Nightmare Dwarrowdelf/02 - Road to Rivendell", scenario: "road-to-rivendell" },
  { set: "The Watcher in the Water Nightmare", prefix: "9015", folder: "02 - Nightmare Khazad Dûm & Dwarrowdelf/02 - Nightmare Dwarrowdelf/03 - The Watcher in the Water", scenario: "the-watcher-in-the-water" },
  { set: "The Long Dark Nightmare", prefix: "9016", folder: "02 - Nightmare Khazad Dûm & Dwarrowdelf/02 - Nightmare Dwarrowdelf/04 - The Long Dark", scenario: "the-long-dark" },
  { set: "Foundations of Stone Nightmare", prefix: "9017", folder: "02 - Nightmare Khazad Dûm & Dwarrowdelf/02 - Nightmare Dwarrowdelf/05 - Foundations of Stone", scenario: "foundations-of-stone" },
  { set: "Shadow and Flame Nightmare", prefix: "9018", folder: "02 - Nightmare Khazad Dûm & Dwarrowdelf/02 - Nightmare Dwarrowdelf/06 - Shadow and Flame", scenario: "shadow-and-flame" },
  { set: "Peril in Pelargir Nightmare", prefix: "9019", folder: "03 - Nightmare Heirs of Númenor & Against the Shadow/01 - Nightmare Heirs of Númenor/01 - Peril in Pelargir", scenario: "peril-in-pelargir" },
  { set: "Into Ithilien Nightmare", prefix: "9020", folder: "03 - Nightmare Heirs of Númenor & Against the Shadow/01 - Nightmare Heirs of Númenor/02 - Into Ithilien", scenario: "into-ithilien" },
  { set: "The Siege of Cair Andros Nightmare", prefix: "9021", folder: "03 - Nightmare Heirs of Númenor & Against the Shadow/01 - Nightmare Heirs of Númenor/03 - The Siege of Cair Andros", scenario: "the-siege-of-cair-andros" },
  { set: "The Steward's Fear Nightmare", prefix: "9022", folder: "03 - Nightmare Heirs of Númenor & Against the Shadow/02 - Nightmare Against the Shadow/01 - The Stewards Fear", scenario: "the-stewards-fear" },
  { set: "The Drúadan Forest Nightmare", prefix: "9023", folder: "03 - Nightmare Heirs of Númenor & Against the Shadow/02 - Nightmare Against the Shadow/02 - The Drúadan Forest", scenario: "the-druadan-forest" },
  { set: "Encounter at Amon Dîn Nightmare", prefix: "9024", folder: "03 - Nightmare Heirs of Númenor & Against the Shadow/02 - Nightmare Against the Shadow/03 - Encouter at Amon Dîn", scenario: "encounter-at-amon-din" },
  { set: "Assault on Osgiliath Nightmare", prefix: "9025", folder: "03 - Nightmare Heirs of Númenor & Against the Shadow/02 - Nightmare Against the Shadow/04 - Assault on Osgiliath", scenario: "assault-on-osgiliath" },
  { set: "The Blood of Gondor Nightmare", prefix: "9026", folder: "03 - Nightmare Heirs of Númenor & Against the Shadow/02 - Nightmare Against the Shadow/05 - The Blood of Gondor", scenario: "the-blood-of-gondor" },
  { set: "The Morgul Vale Nightmare", prefix: "9027", folder: "03 - Nightmare Heirs of Númenor & Against the Shadow/02 - Nightmare Against the Shadow/06 - The Morgul Vale", scenario: "the-morgul-vale" },
  { set: "The Fords of Isen Nightmare", prefix: "9028", folder: "04 - Nightmare The Voice of Isengard & The Ring-maker/01 - Nightmare The Voice of Isengard/01 - The Fords of Isen", scenario: "the-fords-of-isen" },
  { set: "To Catch an Orc Nightmare", prefix: "9029", folder: "04 - Nightmare The Voice of Isengard & The Ring-maker/01 - Nightmare The Voice of Isengard/02 - To Catch an Orc", scenario: "to-catch-an-orc" },
  { set: "Into Fangorn Nightmare", prefix: "9030", folder: "04 - Nightmare The Voice of Isengard & The Ring-maker/01 - Nightmare The Voice of Isengard/03 - Into Fangorn", scenario: "into-fangorn" },
  { set: "The Dunland Trap Nightmare", prefix: "9031", folder: "04 - Nightmare The Voice of Isengard & The Ring-maker/02 - Nightmare The Ring-maker/01 - The Dunland Trap", scenario: "the-dunland-trap" },
  { set: "The Three Trials Nightmare", prefix: "9032", folder: "04 - Nightmare The Voice of Isengard & The Ring-maker/02 - Nightmare The Ring-maker/02 - The Three Trials", scenario: "the-three-trials" },
  { set: "Trouble in Tharbad Nightmare", prefix: "9033", folder: "04 - Nightmare The Voice of Isengard & The Ring-maker/02 - Nightmare The Ring-maker/03 - Trouble in Tharbad", scenario: "trouble-in-tharbad" },
  { set: "The Nîn-in-Eilph Nightmare", prefix: "9034", folder: "04 - Nightmare The Voice of Isengard & The Ring-maker/02 - Nightmare The Ring-maker/04 - The Nîn in Eilph", scenario: "the-nin-in-eilph" },
  { set: "Celebrimbor's Secret Nightmare", prefix: "9035", folder: "04 - Nightmare The Voice of Isengard & The Ring-maker/02 - Nightmare The Ring-maker/05 - Celebrimbors Secret", scenario: "celebrimbors-secret" },
  { set: "The Antlered Crown Nightmare", prefix: "9036", folder: "04 - Nightmare The Voice of Isengard & The Ring-maker/02 - Nightmare The Ring-maker/06 - The Antlered Crown", scenario: "the-antlered-crown" },
  { set: "Intruders in Chetwood Nightmare", prefix: "9037", folder: "05 - Nightmare The Lost Realm & Angmar Awakend/01 - Nightmare The Lost Realm/01 - Invaders in Chetwood", scenario: "intruders-in-chetwood" },
  { set: "The Weather Hills Nightmare", prefix: "9038", folder: "05 - Nightmare The Lost Realm & Angmar Awakend/01 - Nightmare The Lost Realm/02 - The Weather Hills", scenario: "the-weather-hills" },
  { set: "Deadmen's Dike Nightmare", prefix: "9039", folder: "05 - Nightmare The Lost Realm & Angmar Awakend/01 - Nightmare The Lost Realm/03 - Deadmen's Dike", scenario: "deadmens-dike" },
  { set: "The Wastes of Eriador Nightmare", prefix: "9040", folder: "05 - Nightmare The Lost Realm & Angmar Awakend/02 - Nightmare Angmar Awakend/01 - The Wastes of Eriador", scenario: "the-wastes-of-eriador" },
  { set: "Escape from Mount Gram Nightmare", prefix: "9041", folder: "05 - Nightmare The Lost Realm & Angmar Awakend/02 - Nightmare Angmar Awakend/02 - Escape from Mount Gram", scenario: "escape-from-mount-gram" },
  { set: "Across the Ettenmoors Nightmare", prefix: "9042", folder: "05 - Nightmare The Lost Realm & Angmar Awakend/02 - Nightmare Angmar Awakend/03 - Across the Ettenmoors", scenario: "across-the-ettenmoors" },
  { set: "The Treachery of Rhudaur Nightmare", prefix: "9043", folder: "05 - Nightmare The Lost Realm & Angmar Awakend/02 - Nightmare Angmar Awakend/04 - The Treachery of Rhudaur", scenario: "the-treachery-of-rhudaur" },
  { set: "The Battle of Carn Dûm Nightmare", prefix: "9044", folder: "05 - Nightmare The Lost Realm & Angmar Awakend/02 - Nightmare Angmar Awakend/05 - The Battle of Carn Dûm", scenario: "the-battle-of-carn-dum" },
  { set: "The Dread Realm Nightmare", prefix: "9045", folder: "05 - Nightmare The Lost Realm & Angmar Awakend/02 - Nightmare Angmar Awakend/06 - The Dread Realm", scenario: "the-dread-realm" },
  { set: "Voyage Across Belegaer Nightmare", prefix: "9046", folder: "06 - Nightmare The Grey Havens & Dream-chaser/01 - Nightmare The Grey Havens/01 - Voyage Across Belagaer", scenario: "voyage-across-belegaer" },
  { set: "The Fate of Númenor Nightmare", prefix: "9047", folder: "06 - Nightmare The Grey Havens & Dream-chaser/01 - Nightmare The Grey Havens/02 - The Fate of Númenor", scenario: "the-fate-of-numenor" },
  { set: "Raid on the Grey Havens Nightmare", prefix: "9048", folder: "06 - Nightmare The Grey Havens & Dream-chaser/01 - Nightmare The Grey Havens/03 - Raid on the Grey Havens", scenario: "raid-on-the-grey-havens" },
  { set: "Flight of the Stormcaller Nightmare", prefix: "9049", folder: "06 - Nightmare The Grey Havens & Dream-chaser/02 - Nightmare Dream-chaser/01 - Flight of the Stormcaller", scenario: "flight-of-the-stormcaller" },
  { set: "The Thing in the Depths Nightmare", prefix: "9050", folder: "06 - Nightmare The Grey Havens & Dream-chaser/02 - Nightmare Dream-chaser/02 - The Things in the Depths", scenario: "the-thing-in-the-depths" },
  { set: "Temple of the Deceived Nightmare", prefix: "9051", folder: "06 - Nightmare The Grey Havens & Dream-chaser/02 - Nightmare Dream-chaser/03 - Temple of the Deceived", scenario: "temple-of-the-deceived" },
  { set: "The Drowned Ruins Nightmare", prefix: "9052", folder: "06 - Nightmare The Grey Havens & Dream-chaser/02 - Nightmare Dream-chaser/04 - The Drowned Ruins", scenario: "the-drowned-ruins" },
  { set: "A Storm on Cobas Haven Nightmare", prefix: "9053", folder: "06 - Nightmare The Grey Havens & Dream-chaser/02 - Nightmare Dream-chaser/05 - A Storm on Cobas Haven", scenario: "a-storm-on-cobas-haven" },
  { set: "The City of Corsairs Nightmare", prefix: "9054", folder: "06 - Nightmare The Grey Havens & Dream-chaser/02 - Nightmare Dream-chaser/06 - The City of Corsairs", scenario: "the-city-of-corsairs" },
  { set: "We Must Away, Ere Break of Day Nightmare", prefix: "9055", folder: "07 - Nightmare The Hobbit Saga/01 - Nightmare Over Hill and Under Hill/01 - We Must Away, Ere Break of Day", scenario: "we-must-away-ere-break-of-day" },
  { set: "Over the Misty Mountains Grim Nightmare", prefix: "9056", folder: "07 - Nightmare The Hobbit Saga/01 - Nightmare Over Hill and Under Hill/02 - Over the Misty Mountains Grim", scenario: "over-the-misty-mountains-grim" },
  { set: "Dungeons Deep and Caverns Dim Nightmare", prefix: "9057", folder: "07 - Nightmare The Hobbit Saga/01 - Nightmare Over Hill and Under Hill/03 - Dungeons Deep and Caverns Dim", scenario: "dungeons-deep-and-caverns-dim" },
  { set: "Flies and Spiders Nightmare", prefix: "9058", folder: "07 - Nightmare The Hobbit Saga/02 - Nightmare On Doorstep/04 - Flies and Spiders", scenario: "flies-and-spiders" },
  { set: "The Lonely Mountain Nightmare", prefix: "9059", folder: "07 - Nightmare The Hobbit Saga/02 - Nightmare On Doorstep/05 - The Lonely Mountain", scenario: "the-lonely-mountain" },
  { set: "The Battle of Five Armies Nightmare", prefix: "9060", folder: "07 - Nightmare The Hobbit Saga/02 - Nightmare On Doorstep/06 - The Battle of Five Armies", scenario: "the-battle-of-five-armies" },
  { set: "A Shadow of the Past Nightmare", prefix: "9061", folder: "08 - Nightmare The Lord of the Rings Saga/01 - Nightmare The Black Riders/01 - A Shadow of the Past", scenario: "a-shadow-of-the-past" },
  { set: "A Knife in the Dark Nightmare", prefix: "9062", folder: "08 - Nightmare The Lord of the Rings Saga/01 - Nightmare The Black Riders/02 - A Knife in the Dark", scenario: "a-knife-in-the-dark" },
  { set: "Flight to the Ford Nightmare", prefix: "9063", folder: "08 - Nightmare The Lord of the Rings Saga/01 - Nightmare The Black Riders/03 - Flight to the Ford", scenario: "flight-to-the-ford" },
  { set: "The Ring Goes South Nightmare", prefix: "9064", folder: "08 - Nightmare The Lord of the Rings Saga/02 - Nightmare The Road Darkens/01 - The Ring Goes South", scenario: "the-ring-goes-south" },
  { set: "Journey in the Dark Nightmare", prefix: "9065", folder: "08 - Nightmare The Lord of the Rings Saga/02 - Nightmare The Road Darkens/02 - Journey in the Dark", scenario: "journey-in-the-dark" },
  { set: "Breaking of the Fellowship Nightmare", prefix: "9066", folder: "08 - Nightmare The Lord of the Rings Saga/02 - Nightmare The Road Darkens/03 - Breaking of the Fellowship", scenario: "breaking-of-the-fellowship" },
  { set: "The Uruk-hai Nightmare", prefix: "9067", folder: "08 - Nightmare The Lord of the Rings Saga/03 - Nightmare The Treason of Saruman/01 - The Uruk Hai", scenario: "the-uruk-hai" },
  { set: "Helm's Deep Nightmare", prefix: "9068", folder: "08 - Nightmare The Lord of the Rings Saga/03 - Nightmare The Treason of Saruman/02 - Helms Deep", scenario: "helms-deep" },
  { set: "The Road to Isengard Nightmare", prefix: "9069", folder: "08 - Nightmare The Lord of the Rings Saga/03 - Nightmare The Treason of Saruman/03 - The Road to Isengard", scenario: "the-road-to-isengard" },
  { set: "The Passage of the Marshes Nightmare", prefix: "9070", folder: "08 - Nightmare The Lord of the Rings Saga/04 - Nightmare The Land of Shadow/01 - The Passage of the Marshes", scenario: "the-passage-of-the-marshes" },
  { set: "Journey to the Cross-roads Nightmare", prefix: "9071", folder: "08 - Nightmare The Lord of the Rings Saga/04 - Nightmare The Land of Shadow/02 - Journey to the Cross-Roads", scenario: "journey-to-the-cross-roads" },
  { set: "Shelob's Lair Nightmare", prefix: "9072", folder: "08 - Nightmare The Lord of the Rings Saga/04 - Nightmare The Land of Shadow/03 - Shelobs Lair", scenario: "shelobs-lair" },
];

const prefixes = new Set(NIGHTMARE_DECKS.map((deck) => deck.prefix));
if (prefixes.size !== NIGHTMARE_DECKS.length) throw new Error("nightmare-defs: two decks share a prefix");

export const NIGHTMARE_SETS: ReadonlyMap<string, NightmareDeckDef> = new Map(NIGHTMARE_DECKS.map((deck) => [deck.set, deck]));

/** The Nightmare deck played with a built scenario, if it has one. */
export function nightmareDeckOf(scenarioId: string): NightmareDeckDef | undefined {
  return NIGHTMARE_DECKS.find((deck) => deck.scenario === scenarioId);
}

/** The Nightmare deck a code belongs to: its prefix and two more digits. */
export function nightmareDeckOfCode(code: string): NightmareDeckDef | undefined {
  return NIGHTMARE_DECKS.find((deck) => code.length === deck.prefix.length + 2 && code.startsWith(deck.prefix));
}

/** A card printed in a Nightmare deck. */
export function isNightmareCard(card: { printings: readonly { pack: string }[] }): boolean {
  return card.printings.some((printing) => printing.pack === NIGHTMARE_PACK);
}

/** A Nightmare card's code: its deck's prefix and its two-digit collector number. */
export function nightmareCode(deck: Pick<NightmareDeckDef, "prefix">, number: number): string {
  if (!Number.isInteger(number) || number < 1 || number > 99) throw new Error(`nightmare-defs: collector number ${number} is not 1 to 99`);
  return `${deck.prefix}${String(number).padStart(2, "0")}`;
}

// A Nightmare card whose printed set icon is the scenario's set-aside encounter set (the Data task put every card in the
// `encounter` pile; the scan's icon decides): it is shuffled into that set, not into the standard deck. Foundations of Stone:
// 901702 and 901703 bear the Goblins of the Deep icon, 901704 to 901708 the Foundations of Stone icon (set aside at Setup,
// `encounterDeck2`; scans .cache/scans/9017*.A.jpg, docs/scenarios/dwarrowdelf/foundations-of-stone.md, Foundations of Stone).
// Escape from Mount Gram: 904109 Orc of Thaurdir bears the Angmar Orcs icon (axe, 3/3), a set the scenario sets aside at Setup
// (`encounterDeck2`, as 09043 to 09046) and shuffles in at stage 3A; its setup card side B says so (picture 904109.A.jpg).
export const NIGHTMARE_CARD_PILES: Readonly<Record<string, "encounterDeck2" | "unchartedDeck" | "corsairDeck" | "islandMap" | "grottoDeck">> = {
  "901704": "encounterDeck2",
  "901705": "encounterDeck2",
  "901706": "encounterDeck2",
  "901707": "encounterDeck2",
  "901708": "encounterDeck2",
  // The Antlered Crown: 903602 Dunlending Horde bears the Dunlending Warriors icon, not The Antlered Crown's; the setup card's note
  // shuffles it into the Raven deck (the six Dunland enemies set aside at Setup, `encounterDeck2`; scan .cache/scans/903601.B.jpg).
  "903602": "encounterDeck2",
  "904109": "encounterDeck2",
  // The Treachery of Rhudaur: the setup card sets the Sift through the Debris, Decipher Ancient Texts and Quiet the Spirits encounter sets aside, out of play
  // (scans .cache/scans/904301.A.jpg; the icons on 904307 Apostate of Angmar = Quiet the Spirits, 904308 Secret Antechamber = Sift through the Debris,
  // 904309 Life Drain = Decipher Ancient Texts). 904302 to 904306 bear the Treachery of Rhudaur icon and stay in the main deck. The three sets share the
  // one pile; each card's `encounterSet` tells them apart.
  "904307": "encounterDeck2",
  "904308": "encounterDeck2",
  "904309": "encounterDeck2",
  // The Fate of Númenor: 904707 Desecrated Grounds and 904708 Forsaken City are Uncharted locations (their back is the Lost Island side), reprinted
  // with the Nightmare deck's Uncharted deck, which replaces the original one (setup card side B's note). The other Uncharted cards, 904703 to 904706,
  // take the slots of the removed copies of their titles; these two have no original to replace, so they join the `unchartedDeck` pile (scans .cache/scans/9047*.A.jpg).
  "904707": "unchartedDeck",
  "904708": "unchartedDeck",
  // The Thing in the Depths: 905006 to 905008 (Slithering Arm, Crashing Arm, Deep Maelstrom) bear The Thing in the Depths icon, a set the Setup
  // sets aside (`encounterDeck2`); the Stormcaller, Corsair Raiders and Nightmare-set icons on 905002 to 905005 are the main deck's
  // (scans .cache/pictures/9050*.A.jpg, docs/scenarios/dream-chaser.md, The Thing in the Depths).
  "905006": "encounterDeck2",
  "905007": "encounterDeck2",
  "905008": "encounterDeck2",
  // Temple of the Deceived: the setup card builds the Island Map from the six new "Edge of the Temple" locations (905102 to 905104, Uncharted,
  // the same Edge side on their backs), so they are `islandMap` cards, not encounter cards (905101:A:2).
  "905102": "islandMap",
  "905103": "islandMap",
  "905104": "islandMap",
  // The Drowned Ruins: 905202 and 905203 are Grotto locations whose Underwater sides are 905204 and 905205 (NIGHTMARE_CARD_BACKS); they join the
  // Grotto deck, which the setup card's removals thin ("1x Cursed Caverns / Twisting Hollow"; scans .cache/pictures/9052*.A.jpg).
  "905202": "grottoDeck",
  "905203": "grottoDeck",
  // A Storm on Cobas Haven: the recipe shuffles every card into the standard deck and the quest's Setup prepares the Corsair deck from it (dcce.corsair-deck),
  // so its one non-ship enemy, 905305, is dealt to the Corsair deck as the scenario's own are.
  "905305": "corsairDeck",
  // The City of Corsairs: the cards with the City of Corsairs icon join the set the Setup sets aside (`encounterDeck2`), the Coast of Umbar ones build
  // the standard deck and, for the non-ship enemy 905403, the Corsair deck ("build the standard encounter deck and Corsair deck"; scans .cache/pictures/9054*.A.jpg).
  "905407": "encounterDeck2",
  "905408": "encounterDeck2",
  "905409": "encounterDeck2",
  "905410": "encounterDeck2",
  "905403": "corsairDeck",
  // Over the Misty Mountains Grim: 905605 to 905608 bear The Great Goblin icon, the set that forms the second encounter deck
  // (the setup card shuffles "the cards with The Great Goblin encounter set icon into the second encounter deck"). 905602 to 905604
  // bear the Over the Misty Mountains Grim icon (first deck). .cache/pictures/9056*.A.jpg.
  "905605": "encounterDeck2",
  "905606": "encounterDeck2",
  "905607": "encounterDeck2",
  "905608": "encounterDeck2",
};

/** The Underwater side printed on the same card as a Grotto card of NIGHTMARE_CARD_PILES: the back is not dealt on its own. */
export const NIGHTMARE_CARD_BACKS: Readonly<Record<string, string>> = { "905202": "905204", "905203": "905205" };
const BACK_CODES: ReadonlySet<string> = new Set(Object.values(NIGHTMARE_CARD_BACKS));
export const isNightmareBackSide = (code: string): boolean => BACK_CODES.has(code);
