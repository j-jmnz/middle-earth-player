// The second set of feats, the Progression and Multiplayer families: the official steps of the original release order that were playable when it was released (docs/brief.md, Feats).
// "Of the set" in a condition of the set is this list and no other, so a step added to data/progression.json later moves no finished feat. Written once from that file
// (second-set.test.ts keeps each entry a real, playable step). Pure data.

export type SetStep = { id: string; scenarios: readonly string[]; optional?: true; saga?: true };

/** The official steps, in release order. */
export const SET_STEPS: readonly SetStep[] = [
  { id: "core-set", scenarios: ["passage-through-mirkwood", "journey-along-the-anduin", "escape-from-dol-guldur"] },
  { id: "the-hunt-for-gollum", scenarios: ["the-hunt-for-gollum"] },
  { id: "conflict-at-the-carrock", scenarios: ["conflict-at-the-carrock"] },
  { id: "a-journey-to-rhosgobel", scenarios: ["a-journey-to-rhosgobel"] },
  { id: "the-massing-at-osgiliath", scenarios: ["the-massing-at-osgiliath"], optional: true },
  { id: "the-hills-of-emyn-muil", scenarios: ["the-hills-of-emyn-muil"] },
  { id: "the-dead-marshes", scenarios: ["the-dead-marshes"] },
  { id: "return-to-mirkwood", scenarios: ["return-to-mirkwood"] },
  { id: "khazad-dum", scenarios: ["into-the-pit", "the-seventh-level", "flight-from-moria"] },
  { id: "the-redhorn-gate", scenarios: ["the-redhorn-gate"] },
  { id: "road-to-rivendell", scenarios: ["road-to-rivendell"] },
  { id: "the-watcher-in-the-water", scenarios: ["the-watcher-in-the-water"] },
  { id: "the-long-dark", scenarios: ["the-long-dark"] },
  { id: "foundations-of-stone", scenarios: ["foundations-of-stone"] },
  { id: "shadow-and-flame", scenarios: ["shadow-and-flame"] },
  { id: "the-hobbit-over-hill-and-under-hill", scenarios: ["we-must-away-ere-break-of-day", "over-the-misty-mountains-grim", "dungeons-deep-and-caverns-dim"], saga: true },
  { id: "the-battle-of-lake-town", scenarios: ["the-battle-of-lake-town"], optional: true },
  { id: "heirs-of-numenor", scenarios: ["peril-in-pelargir", "into-ithilien", "the-siege-of-cair-andros"] },
  { id: "the-hobbit-on-the-doorstep", scenarios: ["flies-and-spiders", "the-lonely-mountain", "the-battle-of-five-armies"], saga: true },
  { id: "the-stewards-fear", scenarios: ["the-stewards-fear"] },
  { id: "the-druadan-forest", scenarios: ["the-druadan-forest"] },
  { id: "encounter-at-amon-din", scenarios: ["encounter-at-amon-din"] },
  { id: "assault-on-osgiliath", scenarios: ["assault-on-osgiliath"] },
  { id: "the-black-riders", scenarios: ["a-shadow-of-the-past", "a-knife-in-the-dark", "flight-to-the-ford"], saga: true },
  { id: "the-blood-of-gondor", scenarios: ["the-blood-of-gondor"] },
  { id: "the-stone-of-erech", scenarios: ["the-stone-of-erech"], optional: true },
  { id: "the-morgul-vale", scenarios: ["the-morgul-vale"] },
  { id: "the-voice-of-isengard", scenarios: ["the-fords-of-isen", "to-catch-an-orc", "into-fangorn"] },
  { id: "the-dunland-trap", scenarios: ["the-dunland-trap"] },
  { id: "the-three-trials", scenarios: ["the-three-trials"] },
  { id: "trouble-in-tharbad", scenarios: ["trouble-in-tharbad"] },
  { id: "the-road-darkens", scenarios: ["the-ring-goes-south", "journey-in-the-dark", "breaking-of-the-fellowship"], saga: true },
  { id: "the-nin-in-eilph", scenarios: ["the-nin-in-eilph"] },
  { id: "the-old-forest", scenarios: ["the-old-forest"], optional: true },
  { id: "celebrimbors-secret", scenarios: ["celebrimbors-secret"] },
  { id: "the-antlered-crown", scenarios: ["the-antlered-crown"] },
  { id: "fog-on-the-barrow-downs", scenarios: ["fog-on-the-barrow-downs"], optional: true },
  { id: "the-lost-realm", scenarios: ["intruders-in-chetwood", "the-weather-hills", "deadmens-dike"] },
  { id: "the-treason-of-saruman", scenarios: ["the-uruk-hai", "helms-deep", "the-road-to-isengard"], saga: true },
  { id: "the-wastes-of-eriador", scenarios: ["the-wastes-of-eriador"] },
  { id: "escape-from-mount-gram", scenarios: ["escape-from-mount-gram"] },
  { id: "across-the-ettenmoors", scenarios: ["across-the-ettenmoors"] },
  { id: "the-treachery-of-rhudaur", scenarios: ["the-treachery-of-rhudaur"] },
  { id: "the-battle-of-carn-dum", scenarios: ["the-battle-of-carn-dum"] },
  { id: "the-land-of-shadow", scenarios: ["the-passage-of-the-marshes", "journey-to-the-cross-roads", "shelobs-lair"], saga: true },
  { id: "the-dread-realm", scenarios: ["the-dread-realm"] },
  { id: "the-grey-havens", scenarios: ["voyage-across-belegaer", "the-fate-of-numenor", "raid-on-the-grey-havens"] },
  { id: "the-ruins-of-belegost", scenarios: ["the-ruins-of-belegost"], optional: true },
  { id: "murder-at-the-prancing-pony", scenarios: ["murder-at-the-prancing-pony"], optional: true },
  { id: "flight-of-the-stormcaller", scenarios: ["flight-of-the-stormcaller"] },
  { id: "the-thing-in-the-depths", scenarios: ["the-thing-in-the-depths"] },
  { id: "temple-of-the-deceived", scenarios: ["temple-of-the-deceived"] },
  { id: "the-flame-of-the-west", scenarios: ["the-passing-of-the-grey-company", "the-siege-of-gondor", "the-battle-of-the-pelennor-fields"], saga: true },
  { id: "the-drowned-ruins", scenarios: ["the-drowned-ruins"] },
  { id: "a-storm-on-cobas-haven", scenarios: ["a-storm-on-cobas-haven"] },
  { id: "the-city-of-corsairs", scenarios: ["the-city-of-corsairs"] },
  { id: "the-sands-of-harad", scenarios: ["escape-from-umbar", "desert-crossing", "the-long-arm-of-mordor"] },
  { id: "the-mumakil", scenarios: ["the-mumakil"] },
  { id: "the-siege-of-annuminas", scenarios: ["the-siege-of-annuminas"], optional: true },
  { id: "race-across-harad", scenarios: ["race-across-harad"] },
  { id: "beneath-the-sands", scenarios: ["beneath-the-sands"] },
  { id: "the-black-serpent", scenarios: ["the-black-serpent"] },
  { id: "the-mountain-of-fire", scenarios: ["the-tower-of-cirith-ungol", "the-black-gate-opens", "mount-doom"], saga: true },
  { id: "the-dungeons-of-cirith-gurat", scenarios: ["the-dungeons-of-cirith-gurat"] },
  { id: "the-crossings-of-poros", scenarios: ["the-crossings-of-poros"] },
  { id: "attack-on-dol-guldur", scenarios: ["attack-on-dol-guldur"], optional: true },
  { id: "the-wilds-of-rhovanion", scenarios: ["journey-up-the-anduin", "lost-in-mirkwood", "the-kings-quest"] },
  { id: "the-withered-heath", scenarios: ["the-withered-heath"] },
  { id: "roam-across-rhovanion", scenarios: ["roam-across-rhovanion"] },
  { id: "fire-in-the-night", scenarios: ["fire-in-the-night"] },
  { id: "the-ghost-of-framsburg", scenarios: ["the-ghost-of-framsburg"] },
  { id: "mount-gundabad", scenarios: ["mount-gundabad"] },
  { id: "the-fate-of-wilderland", scenarios: ["the-fate-of-wilderland"] },
  { id: "the-wizards-quest", scenarios: ["the-wizards-quest"], optional: true },
  { id: "the-woodland-realm", scenarios: ["the-woodland-realm"], optional: true },
  { id: "a-shadow-in-the-east", scenarios: ["the-river-running", "danger-in-dorwinion", "the-temple-of-doom"] },
  { id: "wrath-and-ruin", scenarios: ["wrath-and-ruin"] },
  { id: "the-city-of-ulfast", scenarios: ["the-city-of-ulfast"] },
  { id: "challenge-of-the-wainriders", scenarios: ["challenge-of-the-wainriders"] },
  { id: "under-the-ash-mountains", scenarios: ["under-the-ash-mountains"] },
  { id: "the-mines-of-moria", scenarios: ["the-mines-of-moria"], optional: true },
  { id: "escape-from-khazad-dum", scenarios: ["escape-from-khazad-dum"], optional: true },
  { id: "the-land-of-sorrow", scenarios: ["the-land-of-sorrow"] },
  { id: "the-fortress-of-nurn", scenarios: ["the-fortress-of-nurn"] },
  { id: "the-hunt-for-the-dreadnaught", scenarios: ["the-hunt-for-the-dreadnaught"], optional: true },
  { id: "the-dark-of-mirkwood", scenarios: ["the-oath", "the-caves-of-nibin-dum"], optional: true },
];

/** The last step of the first cycle: a quest of a later step is "after the first cycle". */
export const FIRST_CYCLE_END = "return-to-mirkwood";

/** The pack of the 2011 Core Set, as a run's setup names it. */
export const CORE_PACK = "Core";

/** The quests of the optional steps. */
export const OPTIONAL_QUESTS: ReadonlySet<string> = new Set(SET_STEPS.flatMap((step) => (step.optional ? step.scenarios : [])));

/** The quests of the steps after the first cycle. */
export const LATER_QUESTS: ReadonlySet<string> = new Set(SET_STEPS.slice(SET_STEPS.findIndex((step) => step.id === FIRST_CYCLE_END) + 1).flatMap((step) => step.scenarios));

/** The quests a whole progression holds whatever its choice of the Saga Expansions. */
export const WHOLE_PATH: readonly string[] = SET_STEPS.flatMap((step) => (step.saga ? [] : step.scenarios));

/** The steps that hold three quests. */
export const THREE_QUEST_STEPS: readonly SetStep[] = SET_STEPS.filter((step) => step.scenarios.length === 3);
