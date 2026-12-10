// The first set of feats: the cycles, the campaigns and the scenarios that were playable when it was released (docs/plans/achievements-and-feats.md, The first set of
// feats). "Of the set" in a condition is this list and no other, so a scenario or a campaign added later brings a new set and moves no finished feat. Written once from
// data/campaigns and src/campaign/playable.ts (set.test.ts keeps each entry a real, playable scenario of its group). Pure data.

export type SetGroup = { id: string; kind: "campaign" | "cycle"; scenarios: readonly string[] };

/** Every cycle and campaign of the set, in the order of data/campaigns/index.json. A scenario may be in two (The Oath is in Mirkwood Paths and in The Dark of Mirkwood). */
export const SET_GROUPS: readonly SetGroup[] = [
  {
    id: "fellowship-of-the-ring",
    kind: "campaign",
    scenarios: [
    "a-shadow-of-the-past", "a-knife-in-the-dark", "flight-to-the-ford", "the-ring-goes-south", "journey-in-the-dark", "breaking-of-the-fellowship",
    ],
  },
  {
    id: "mirkwood-paths",
    kind: "campaign",
    scenarios: [
    "passage-through-mirkwood", "journey-along-the-anduin", "escape-from-dol-guldur", "the-oath", "the-caves-of-nibin-dum",
    ],
  },
  {
    id: "the-dark-of-mirkwood",
    kind: "campaign",
    scenarios: [
    "the-oath", "the-caves-of-nibin-dum",
    ],
  },
  {
    id: "dream-chaser",
    kind: "campaign",
    scenarios: [
    "voyage-across-belegaer", "the-fate-of-numenor", "raid-on-the-grey-havens", "flight-of-the-stormcaller", "the-thing-in-the-depths",
    "temple-of-the-deceived", "the-drowned-ruins", "a-storm-on-cobas-haven", "the-city-of-corsairs",
    ],
  },
  {
    id: "ered-mithrin",
    kind: "campaign",
    scenarios: [
    "journey-up-the-anduin", "lost-in-mirkwood", "the-kings-quest", "the-withered-heath", "roam-across-rhovanion", "fire-in-the-night",
    "the-ghost-of-framsburg", "mount-gundabad", "the-fate-of-wilderland",
    ],
  },
  {
    id: "angmar-awakened",
    kind: "campaign",
    scenarios: [
    "intruders-in-chetwood", "the-weather-hills", "deadmens-dike", "the-wastes-of-eriador", "escape-from-mount-gram", "across-the-ettenmoors",
    "the-treachery-of-rhudaur", "the-battle-of-carn-dum", "the-dread-realm",
    ],
  },
  {
    id: "the-two-towers",
    kind: "campaign",
    scenarios: [
    "the-uruk-hai", "helms-deep", "the-road-to-isengard", "the-passage-of-the-marshes", "journey-to-the-cross-roads", "shelobs-lair",
    ],
  },
  {
    id: "the-return-of-the-king",
    kind: "campaign",
    scenarios: [
    "the-passing-of-the-grey-company", "the-siege-of-gondor", "the-battle-of-the-pelennor-fields", "the-tower-of-cirith-ungol",
    "the-black-gate-opens", "mount-doom",
    ],
  },
  {
    id: "shadows-of-mirkwood",
    kind: "cycle",
    scenarios: [
    "the-hunt-for-gollum", "conflict-at-the-carrock", "a-journey-to-rhosgobel", "the-hills-of-emyn-muil", "the-dead-marshes", "return-to-mirkwood",
    ],
  },
  {
    id: "dwarrowdelf",
    kind: "cycle",
    scenarios: [
    "into-the-pit", "the-seventh-level", "flight-from-moria", "the-redhorn-gate", "road-to-rivendell", "the-watcher-in-the-water", "the-long-dark",
    "foundations-of-stone", "shadow-and-flame",
    ],
  },
  {
    id: "the-hobbit",
    kind: "cycle",
    scenarios: [
    "we-must-away-ere-break-of-day", "over-the-misty-mountains-grim", "dungeons-deep-and-caverns-dim", "flies-and-spiders", "the-lonely-mountain",
    "the-battle-of-five-armies",
    ],
  },
  {
    id: "against-the-shadow",
    kind: "cycle",
    scenarios: [
    "peril-in-pelargir", "into-ithilien", "the-siege-of-cair-andros", "the-stewards-fear", "the-druadan-forest", "encounter-at-amon-din",
    "assault-on-osgiliath", "the-blood-of-gondor", "the-morgul-vale",
    ],
  },
  {
    id: "the-ring-maker",
    kind: "cycle",
    scenarios: [
    "the-fords-of-isen", "to-catch-an-orc", "into-fangorn", "the-dunland-trap", "the-three-trials", "trouble-in-tharbad", "the-nin-in-eilph",
    "celebrimbors-secret", "the-antlered-crown",
    ],
  },
  {
    id: "haradrim",
    kind: "cycle",
    scenarios: [
    "escape-from-umbar", "desert-crossing", "the-long-arm-of-mordor", "the-mumakil", "race-across-harad", "beneath-the-sands", "the-black-serpent",
    "the-dungeons-of-cirith-gurat", "the-crossings-of-poros",
    ],
  },
  {
    id: "vengeance-of-mordor",
    kind: "cycle",
    scenarios: [
    "the-river-running", "danger-in-dorwinion", "the-temple-of-doom", "wrath-and-ruin", "the-city-of-ulfast", "challenge-of-the-wainriders",
    "under-the-ash-mountains", "the-land-of-sorrow", "the-fortress-of-nurn",
    ],
  },
  {
    id: "oaths-of-the-rohirrim",
    kind: "cycle",
    scenarios: [
    "ambush-at-erelas", "the-battle-for-the-beacon", "the-horse-lords-ire",
    ],
  },
  {
    id: "standalone-scenarios",
    kind: "cycle",
    scenarios: [
    "the-massing-at-osgiliath", "the-battle-of-lake-town", "the-stone-of-erech", "the-old-forest", "fog-on-the-barrow-downs",
    "the-ruins-of-belegost", "murder-at-the-prancing-pony", "the-siege-of-annuminas", "attack-on-dol-guldur", "the-wizards-quest",
    "the-woodland-realm", "the-mines-of-moria", "escape-from-khazad-dum", "the-hunt-for-the-dreadnaught",
    ],
  },
];

/** The scenarios of the set that have a Nightmare deck (NIGHTMARE_PLAYABLE, src/campaign/playable.ts, at the release). */
export const SET_NIGHTMARE: readonly string[] = [
    "a-shadow-of-the-past", "a-knife-in-the-dark", "flight-to-the-ford", "the-ring-goes-south", "passage-through-mirkwood",
    "journey-along-the-anduin", "escape-from-dol-guldur", "the-hunt-for-gollum", "conflict-at-the-carrock", "a-journey-to-rhosgobel",
    "the-hills-of-emyn-muil", "the-dead-marshes", "return-to-mirkwood", "into-the-pit", "the-seventh-level", "flight-from-moria", "the-redhorn-gate",
    "road-to-rivendell", "the-watcher-in-the-water", "the-long-dark", "foundations-of-stone", "shadow-and-flame", "journey-in-the-dark",
    "breaking-of-the-fellowship", "peril-in-pelargir", "into-ithilien", "the-siege-of-cair-andros", "the-morgul-vale", "the-blood-of-gondor",
    "assault-on-osgiliath", "the-uruk-hai", "helms-deep", "the-road-to-isengard", "the-passage-of-the-marshes", "journey-to-the-cross-roads",
    "shelobs-lair", "the-stewards-fear", "the-druadan-forest", "encounter-at-amon-din", "the-dunland-trap", "the-three-trials", "trouble-in-tharbad",
    "intruders-in-chetwood", "the-weather-hills", "deadmens-dike", "the-nin-in-eilph", "celebrimbors-secret", "the-antlered-crown",
    "the-fords-of-isen", "to-catch-an-orc", "into-fangorn", "the-wastes-of-eriador", "escape-from-mount-gram", "across-the-ettenmoors",
    "the-treachery-of-rhudaur", "the-battle-of-carn-dum", "the-dread-realm", "flight-of-the-stormcaller", "the-thing-in-the-depths",
    "temple-of-the-deceived", "the-drowned-ruins", "a-storm-on-cobas-haven", "the-city-of-corsairs", "we-must-away-ere-break-of-day",
    "over-the-misty-mountains-grim", "dungeons-deep-and-caverns-dim", "voyage-across-belegaer", "the-fate-of-numenor", "raid-on-the-grey-havens",
    "flies-and-spiders", "the-lonely-mountain", "the-battle-of-five-armies",
];

/** The three campaigns of The Lord of the Rings saga. */
export const SAGA_CAMPAIGNS: readonly string[] = ["fellowship-of-the-ring", "the-two-towers", "the-return-of-the-king"];

export const SET_SCENARIOS: readonly string[] = [...new Set(SET_GROUPS.flatMap((group) => group.scenarios))];
