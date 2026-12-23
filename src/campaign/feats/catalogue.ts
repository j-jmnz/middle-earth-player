// The catalogue of the feats, the first set and the second (the Progression and Multiplayer families) (docs/brief.md, Feats): one typed list, a feat's id, set, tier, name, description,
// condition as data, multiplier and picture. The description is the condition in the game's words, and a test holds it equal to the English of the condition
// (render.ts). The multiplier is the count a counted feat asks for (1 for every other). A tier here is also a family: the Nightmare, Slayer, Kindred, Progression and Multiplayer
// families are tiers of their own, in the order the Feats screen lists them. Pure data.
import type { Check, Condition } from "./conditions.ts";
import { SAGA_CAMPAIGNS } from "./set.ts";

export type Tier = "stone" | "silver" | "gold" | "nightmare" | "slayer" | "kindred" | "progression" | "multiplayer" | "mithril";

/** The tiers in the order the Feats screen lists them. */
export const TIERS: readonly Tier[] = ["stone", "silver", "gold", "nightmare", "slayer", "kindred", "progression", "multiplayer", "mithril"];

export type Feat = {
  id: string;
  // The set the feat belongs to; a new set brings new feats and moves none of these.
  set: "first" | "second";
  tier: Tier;
  name: string;
  description: string;
  condition: Condition;
  multiplier: number;
  // The picture's file, assets/images/feats/<id>.png.
  picture: string;
};

const feat = (tier: Tier, id: string, name: string, description: string, condition: Condition, multiplier = 1): Feat => ({ id, set: tier === "progression" || tier === "multiplayer" ? "second" : "first", tier, name, description, condition, multiplier, picture: `assets/images/feats/${id}.png` });

const WON: Check = { check: "won" };
const NIGHTMARE: Check = { check: "difficulty", is: "Nightmare" };
const run = (...checks: Check[]): Condition => ({ form: "run", checks });
const win = (...checks: Check[]): Condition => run(WON, ...checks);
const nightmare = (...checks: Check[]): Condition => run(WON, NIGHTMARE, ...checks);
const only = (sphere: string): Condition => win({ check: "heroesOnlySphere", sphere });
const kindred = (trait: string): Condition => win({ check: "heroesOnlyTrait", trait });
const PROGRESSION: Check = { check: "progression" };
const ONLINE: Check = { check: "online" };
const dealt = (...checks: Check[]): Condition => win(PROGRESSION, ...checks);
const online = (...checks: Check[]): Condition => win(ONLINE, ...checks);
const slayer = (trait: string): Condition => ({ form: "destroy", trait });

export const FEATS: readonly Feat[] = [
  feat("stone", "the-road-goes-ever-on", "The Road Goes Ever On", "Finish a game, won or lost.", run({ check: "finished" })),
  feat("stone", "a-light-in-dark-places", "A Light in Dark Places", "Win a scenario.", win()),
  feat("stone", "gathering-of-the-company", "Gathering of the Company", "Win with a deck you built, imported or changed.", win({ check: "notPrebuilt" })),
  feat("stone", "lone-wanderer", "Lone Wanderer", "Quest successfully with one character committed.", run({ check: "committed", exactly: 1 })),
  feat("stone", "the-tale-begins", "The Tale Begins", "Win the first scenario of a campaign.", win({ check: "firstOfCampaign" })),
  feat("stone", "onward", "Onward", "Quest successfully by 20 or more.", run({ check: "fact", fact: "bestMargin", atLeast: 20 })),
  feat("stone", "together-we-strike", "Together We Strike", "Destroy an enemy with one attack by three or more characters.", run({ check: "fact", fact: "mostAttackers", atLeast: 3 })),
  feat("stone", "swift-arrows", "Swift Arrows", "Destroy two enemies in one combat phase.", run({ check: "fact", fact: "mostInCombat", atLeast: 2 })),
  feat("stone", "shield-wall", "Shield-wall", "Defend three attacks in one round with no damage to a defender.", run({ check: "fact", fact: "cleanMost", atLeast: 3 })),
  feat("stone", "not-all-who-wander", "Not All Who Wander", "Explore four locations in one game.", run({ check: "fact", fact: "explored", atLeast: 4 })),
  feat("stone", "the-blade-reforged", "The Blade Reforged", "Win a scenario that you lost before.", { form: "earlier", relation: "lostBefore" }),

  feat("silver", "banner-of-leadership", "Banner of Leadership", "Win with only Leadership heroes.", only("leadership")),
  feat("silver", "edge-of-tactics", "Edge of Tactics", "Win with only Tactics heroes.", only("tactics")),
  feat("silver", "flame-of-spirit", "Flame of Spirit", "Win with only Spirit heroes.", only("spirit")),
  feat("silver", "leaf-of-lore", "Leaf of Lore", "Win with only Lore heroes.", only("lore")),
  feat("silver", "the-three-hunters", "The Three Hunters", "Win with Aragorn, Legolas and Gimli among your heroes.", win({ check: "heroesNamed", names: ["Aragorn", "Legolas", "Gimli"] })),
  feat("silver", "kin-and-company", "Kin and Company", "Win with three or more heroes who all share a trait.", win({ check: "sharedTrait", min: 3 })),
  feat("silver", "unseen-by-the-eye", "Unseen by the Eye", "Win with each player's threat at 30 or lower.", win({ check: "threatEach", atMost: 30 })),
  feat("silver", "edge-of-a-knife", "On the Edge of a Knife", "Win with a player's threat at 45 or higher.", win({ check: "threatAny", atLeast: 45 })),
  feat("silver", "none-shall-fall", "None Shall Fall", "Win with no character of yours destroyed.", win({ check: "noCharacterLost" })),
  feat("silver", "last-one-standing", "Last One Standing", "Win with one hero left in play.", win({ check: "heroesLeft", exactly: 1 })),
  feat("silver", "swift-as-the-wind", "Swift as the Wind", "Win in five rounds or fewer.", win({ check: "rounds", atMost: 5 })),
  feat("silver", "stand-together", "Stand Together", "Defend an attack against each player with the same character in one combat phase.", run({ check: "coveredEveryPlayer" })),
  feat("silver", "mighty-blow", "Mighty Blow", "Destroy an enemy with one attack of 12 or more.", run({ check: "fact", fact: "biggestAttack", atLeast: 12 })),
  feat("silver", "a-better-road", "A Better Road", "Win a scenario again with a better score than your best.", { form: "earlier", relation: "betterScore" }),
  feat("silver", "back-again", "Back Again", "Win a scenario again with no hero of your earlier win.", { form: "earlier", relation: "otherHeroes" }),
  feat("silver", "many-paths", "Many Paths", "Win with five different decks.", { form: "count", of: "decks", checks: [WON] }, 5),
  feat("silver", "journeys-end", "Journey's End", "Complete a campaign.", { form: "log", test: "completed", campaigns: "any" }),
  feat("silver", "a-cycle-complete", "A Cycle Complete", "Win every scenario of one cycle.", { form: "cover", scope: "oneGroup", groups: "cycles", nightmare: false }),

  feat("gold", "a-hundred-victories", "A Hundred Victories", "Win 100 games.", { form: "count", of: "runs", checks: [WON] }, 100),
  feat("gold", "a-victory-in-every-land", "A Victory in Every Land", "Win one scenario of each cycle and campaign of the set.", { form: "cover", scope: "eachGroup", groups: "cyclesAndCampaigns", nightmare: false }),
  feat("gold", "the-free-peoples", "The Free Peoples", "Win with 40 different heroes.", { form: "count", of: "heroes", checks: [WON] }, 40),
  feat("gold", "no-one-left-behind", "No One Left Behind", "Complete a campaign with no fallen hero.", { form: "log", test: "noFallen", campaigns: "any" }),
  feat("gold", "faithful-company", "Faithful Company", "Complete a campaign with the heroes you began it with.", { form: "log", test: "sameHeroes", campaigns: "any" }),
  feat("gold", "the-saga-entire", "The Saga Entire", "Complete the three campaigns of The Lord of the Rings saga.", { form: "log", test: "completed", campaigns: { ids: [...SAGA_CAMPAIGNS], label: "The Lord of the Rings saga" } }),
  feat("gold", "keeper-of-the-lists", "Keeper of the Lists", "Complete every achievement of one printed list.", { form: "printedList" }),
  feat("gold", "keeper-of-the-red-book", "Keeper of the Red Book", "Complete every campaign of the set.", { form: "log", test: "completed", campaigns: "all" }),
  feat("gold", "captain-of-the-west", "Captain of the West", "Win every scenario of the set.", { form: "cover", scope: "set", groups: "cyclesAndCampaigns", nightmare: false }),

  feat("nightmare", "into-the-dark", "Into the Dark", "Win a Nightmare game.", nightmare()),
  feat("nightmare", "alone-in-the-night", "Alone in the Night", "Win a Nightmare game with one hero left in play.", nightmare({ check: "heroesLeft", exactly: 1 })),
  feat("nightmare", "not-one-lost", "Not One Lost", "Win a Nightmare game with no hero destroyed.", nightmare({ check: "noHeroLost" })),
  feat("nightmare", "before-the-dawn", "Before the Dawn", "Win a Nightmare game in six rounds or fewer.", nightmare({ check: "rounds", atMost: 6 })),
  feat("nightmare", "under-the-eye", "Under the Eye", "Win a Nightmare game with each player's threat at 35 or lower.", nightmare({ check: "threatEach", atMost: 35 })),
  feat("nightmare", "one-banner-in-the-night", "One Banner in the Night", "Win a Nightmare game with heroes of one sphere only.", nightmare({ check: "oneSphere" })),
  feat("nightmare", "the-same-company", "The Same Company", "Win a scenario in Normal and in Nightmare with the same heroes.", { form: "earlier", relation: "sameHeroesNormalAndNightmare" }),
  feat("nightmare", "a-cycle-of-nights", "A Cycle of Nights", "Win every Nightmare scenario of one cycle or campaign.", { form: "cover", scope: "oneGroup", groups: "cyclesAndCampaigns", nightmare: true }),
  feat("nightmare", "through-shadow", "Through Shadow", "Win 10 different Nightmare scenarios.", { form: "count", of: "scenarios", checks: [WON, NIGHTMARE] }, 10),
  feat("nightmare", "unbroken-by-shadow", "Unbroken by Shadow", "Win every Nightmare scenario of the set.", { form: "cover", scope: "set", groups: "cyclesAndCampaigns", nightmare: true }),

  feat("slayer", "orc-slayer", "Orc Slayer", "Destroy 100 Orc enemies.", slayer("Orc"), 100),
  feat("slayer", "goblin-slayer", "Goblin Slayer", "Destroy 80 Goblin enemies.", slayer("Goblin"), 80),
  feat("slayer", "spider-slayer", "Spider Slayer", "Destroy 50 Spider enemies.", slayer("Spider"), 50),
  feat("slayer", "warg-slayer", "Warg Slayer", "Destroy 45 Warg enemies.", slayer("Warg"), 45),
  feat("slayer", "troll-slayer", "Troll Slayer", "Destroy 25 Troll enemies.", slayer("Troll"), 25),
  feat("slayer", "barrow-bane", "Barrow-bane", "Destroy 100 Undead enemies.", slayer("Undead"), 100),
  feat("slayer", "scourge-of-the-corsairs", "Scourge of the Corsairs", "Destroy 130 Corsair enemies.", slayer("Corsair"), 130),
  feat("slayer", "ringwraith-slayer", "Ringwraith Slayer", "Destroy 25 Nazgûl enemies.", slayer("Nazgûl"), 25),
  feat("slayer", "dragon-slayer", "Dragon Slayer", "Destroy a Dragon enemy.", slayer("Dragon"), 1),
  feat("slayer", "flame-of-udun", "Flame of Udûn", "Win a game with a Balrog enemy in play at the end.", win({ check: "endTrait", trait: "Balrog" })),
  feat("slayer", "foe-hammer", "Foe-hammer", "Earn every other Slayer feat.", { form: "all", of: "slayer" }),

  feat("kindred", "durins-folk", "Durin's Folk", "Win with only Dwarf heroes.", kindred("Dwarf")),
  feat("kindred", "riders-of-the-mark", "Riders of the Mark", "Win with only Rohan heroes.", kindred("Rohan")),
  feat("kindred", "men-of-gondor", "Men of Gondor", "Win with only Gondor heroes.", kindred("Gondor")),
  feat("kindred", "the-firstborn", "The Firstborn", "Win with only Noldor heroes.", kindred("Noldor")),
  feat("kindred", "under-leaf-and-bough", "Under Leaf and Bough", "Win with only Silvan heroes.", kindred("Silvan")),
  feat("kindred", "stout-hearts", "Stout Hearts", "Win with only Hobbit heroes.", kindred("Hobbit")),
  feat("kindred", "rangers-of-the-north", "Rangers of the North", "Win with only Dúnedain heroes.", kindred("Dúnedain")),
  feat("kindred", "men-of-dale", "Men of Dale", "Win with only Dale heroes.", kindred("Dale")),
  feat("kindred", "shepherds-of-the-trees", "Shepherds of the Trees", "Win with only Ent heroes.", kindred("Ent")),
  feat("kindred", "the-last-alliance", "The Last Alliance", "Earn every other Kindred feat.", { form: "all", of: "kindred" }),

  feat("progression", "first-milestone", "First Milestone", "Win a quest in a progression.", dealt()),
  feat("progression", "ten-stones-laid", "Ten Stones Laid", "Win 10 different quests in progressions.", { form: "count", of: "scenarios", checks: [WON, PROGRESSION] }, 10),
  feat("progression", "second-attempt", "Second Attempt", "Win a quest that you lost before in the same progression.", { form: "earlier", relation: "lostBeforeInProgression" }),
  feat("progression", "side-path", "Side Path", "Win a quest of an optional step in a progression.", dealt({ check: "optionalStep" })),
  feat("progression", "old-tools", "Old Tools", "Win a quest after the first cycle with only Core Set cards in a progression.", dealt({ check: "coreSetLater" })),
  feat("progression", "darker-return", "Darker Return", "Win a Nightmare game in a progression.", dealt(NIGHTMARE)),
  feat("progression", "box-by-box", "Box by Box", "Win every quest of five steps that hold three quests in progressions.", { form: "path", test: "threeQuestSteps", steps: 5 }),
  feat("progression", "halfway-marker", "Halfway Marker", "Win 50 different quests in progressions.", { form: "count", of: "scenarios", checks: [WON, PROGRESSION] }, 50),
  feat("progression", "end-of-the-line", "End of the Line", "Win every quest of the set in one progression, the Saga Expansions aside.", { form: "path", test: "whole" }),
  feat("progression", "the-full-shelf", "The Full Shelf", "Earn every other Progression feat.", { form: "all", of: "progression" }),

  feat("multiplayer", "two-at-the-table", "Two at the Table", "Win an online game.", online()),
  feat("multiplayer", "different-strengths", "Different Strengths", "Win online with no sphere shared by the two players' heroes.", online({ check: "noSharedSphere" })),
  feat("multiplayer", "common-cause", "Common Cause", "Win online with one trait shared by every hero of both players.", online({ check: "traitOfAll" })),
  feat("multiplayer", "even-load", "Even Load", "Win online with the two players' threats at most three apart.", online({ check: "threatGap", atMost: 3 })),
  feat("multiplayer", "quick-accord", "Quick Accord", "Win online in five rounds or fewer.", online({ check: "rounds", atMost: 5 })),
  feat("multiplayer", "held-by-a-thread", "Held by a Thread", "Win online with one hero left in play for each player.", online({ check: "heroesLeftEach", exactly: 1 })),
  feat("multiplayer", "shared-night", "Shared Night", "Win a Nightmare game online.", online(NIGHTMARE)),
  feat("multiplayer", "ten-shared-roads", "Ten Shared Roads", "Win 10 different scenarios online.", { form: "count", of: "scenarios", checks: [WON, ONLINE] }, 10),
  feat("multiplayer", "many-hats", "Many Hats", "Win online with 15 different heroes of your own.", { form: "count", of: "heroes", checks: [WON, ONLINE] }, 15),
  feat("multiplayer", "good-neighbours", "Good Neighbours", "Earn every other Multiplayer feat.", { form: "all", of: "multiplayer" }),

  feat("mithril", "true-silver", "True-silver", "Earn every other feat of the first set, the Nightmare, Slayer and Kindred families included.", { form: "all", of: "set" }),
];

/** A feat by its id. */
export const FEAT_BY_ID: ReadonlyMap<string, Feat> = new Map(FEATS.map((one) => [one.id, one]));
