import { stepWith } from "../setup-names.ts";
import type { NameIndex, SetupClause } from "../setup-text.ts";

// Rules: the Setup of the stage 1A cards of A Long-extended Party's standalone scenarios (docs/scenarios/alep-standalone-scenarios.md): The Scouring of the Shire, The Nine are Abroad, The Siege of Erebor, The Hobbit and The Mirror of Galadriel.
// Each pattern is quoted from a Setup line (data/printed/alep-standalone-scenarios.json), names the cards it moves, and returns null for a sentence it does not read (or whose card names find no card),
// so the scenario stays unbuilt and a name is never dropped silently. The steps only record what the Setup says; the engine half of each scenario runs them.
export function readAlepStandaloneScenarios(sentence: string, names: NameIndex): SetupClause[] | null {
  let match: RegExpExecArray | null;
  const named = (phrase: string | undefined): string[] => names.codesOf(phrase ?? "");

  // The Hobbit: "Set Bilbo Baggins, all boons and burdens, and the Adventure objective aside, out of play": the named hero, every boon and burden (the treasure cards of the scenario) and the objective with the trait Adventure.
  if ((match = /^Set (?:Baggins )?(.+?),? all boons and burdens,? and the (\w+) objective aside,? out of play$/i.exec(sentence))) {
    const hero = named(match[1]);
    const adventure = names.cards.filter((card) => card.type === "objective" && card.traits.includes(match?.[2] ?? "\u0000")).map((card) => card.code);
    const treasure = names.cards.filter((card) => card.type === "treasure").map((card) => card.code);
    return hero.length === 0 || adventure.length === 0 ? null : [{ kind: "aside", codes: [...hero, ...treasure, ...adventure], allCopies: false }];
  }
  // The Hobbit: "Create the boons area (see rules)" (alep.the-hobbit-boons-area).
  if (/^Create the boons area \(see rules\)$/i.test(sentence)) return [stepWith([])("createBoonsArea")];
  // The Hobbit: "Create 5 piles of faceup encounter cards: Stage 2, ... and Stage 6 by separating the encounter cards by their Stage X trait": the cards of the stage traits, set aside.
  if ((match = /^Create (\d+) piles of faceup encounter cards: Stage 2, Stage 3, Stage 4, Stage 5,? and Stage 6 by separating the encounter cards by their Stage X trait$/i.exec(sentence))) {
    const staged = names.cards.filter((card) => card.traits.some((trait) => /^Stage [2-6]$/.test(trait))).map((card) => card.code);
    return staged.length === 0 || Number(match[1]) !== 5 ? null : [stepWith(staged)("createStagePiles", { count: 5 })];
  }
  // The Hobbit: "Remind the players that Thorin's Company is a valid contract to select for this scenario."
  if (/^Remind the players that .+ is a valid contract to select for this scenario$/i.test(sentence)) return [stepWith([])("remindContract")];
  // The Hobbit: "Read the Master Burglar player card."
  if ((match = /^Read the (.+?) player card$/i.exec(sentence))) {
    const codes = named(match[1]);
    return codes.length === 0 ? null : [stepWith(codes)("readPlayerCard")];
  }
  // The Mirror of Galadriel: "From The Mirror of Galadriel encounter set, choose a Scenario and a Villain objective. Then choose a Wave 1 and a Wave 2 objective that reference products a player owns in their collection (...)": the objectives of the set.
  if (/^From The Mirror of Galadriel encounter set, choose a Scenario and a Villain objective$/i.test(sentence) || /^Then choose a Wave 1 and a Wave 2 objective that reference products a player owns in their collection(?: \(.*\))?$/i.test(sentence)) {
    // The cards of the product's own module sets (Gondor, Sauron) are what the chosen Scenario and Villain objectives' Setup searches, so the step holds them with the objectives.
    const modules = names.cards.filter((card) => (card.type === "objective" && card.encounterSet === "The Mirror of Galadriel" && card.traits.some((trait) => /^(?:Scenario|Villain|Wave [12])$/.test(trait))) || card.encounterSet?.startsWith("The Mirror of Galadriel - ")).map((card) => card.code);
    return modules.length === 0 ? null : [stepWith(modules)("chooseModuleObjectives")];
  }
  if (/^Remove any unchosen objectives from the game$/i.test(sentence)) return [stepWith([])("removeUnchosenObjectives")];
  if ((match = /^Resolve the Setup effects on the (\d+) chosen objectives$/i.exec(sentence))) return [stepWith([])("resolveChosenObjectives", { count: Number(match[1]) })];
  if (/^Do not flip this card over until the end of Setup$/i.test(sentence)) return [stepWith([])("holdQuestFaceup")];
  // The Scouring of the Shire: "Create the Sharkey deck (see insert)": the five Sharkey treacheries are the second encounter deck (the rules sheet: the Sharkey deck is every Sharkey treachery of the encounter deck).
  if (/^Create the Sharkey deck \(see insert\)$/i.test(sentence)) {
    const sharkey = names.cards.filter((card) => card.type === "treachery" && card.traits.includes("Sharkey")).map((card) => card.code);
    return sharkey.length === 0 ? null : [stepWith(sharkey)("buildSharkeyDeck")];
  }
  // The Scouring of the Shire: "Set Saruman, Brandywine Gate, Three-farthing Stone, and each encounter side quest aside, out of play."
  if ((match = /^Set (.+?),? and each encounter side quest aside,? out of play$/i.exec(sentence))) {
    const codes = [...named(match[1]), ...names.cards.filter((card) => card.type === "encounter-side-quest").map((card) => card.code)];
    return named(match[1]).length === 0 ? null : [{ kind: "aside", codes, allCopies: false }];
  }
  // The Nine are Abroad: "Assemble the Middle-earth Map": the ten Region cards (the set Regions) form the map.
  if (/^Assemble the Middle-earth Map$/i.test(sentence)) {
    const regions = names.cards.filter((card) => card.encounterSet === "Regions").map((card) => card.code);
    return regions.length === 0 ? null : [stepWith(regions)("assembleMap", { asideSets: ["Regions"] })];
  }
  // The Nine are Abroad: "Place 1 progress token on the region that shares a Trait with the greatest number of heroes."
  if ((match = /^Place (\d+) progress tokens? on the region that shares a Trait with the greatest number of heroes$/i.exec(sentence))) return [stepWith([])("placeStartProgress", { count: Number(match[1]) })];
  // The Nine are Abroad: "This is your current region."
  if (/^This is your current region$/i.test(sentence)) return [stepWith([])("setCurrentRegion")];
  // The Nine are Abroad: "Put Shadows of Terror into play, Abroad side faceup."
  if ((match = /^Put (.+?) into play, (.+?) side faceup$/i.exec(sentence))) {
    const codes = named(match[1]);
    return codes.length === 0 ? null : [{ kind: "putIntoPlay", codes }];
  }
  // The Nine are Abroad: "Choose a player to take control of Dúnedain Tracker, Standard side faceup."
  if ((match = /^Choose a player to take control of (.+?), (.+?) side faceup$/i.exec(sentence))) {
    const codes = named(match[1]);
    return codes.length === 0 ? null : [stepWith(codes)("takeControl")];
  }
  // The Nine are Abroad: "If there are 2 or more groups, flip it to the Epic side, and familiarize yourself with the treachery called The Nine Are Abroad."
  if (/^If there are (\d+) or more groups, flip it to the (.+?) side, and familiarize yourself with the treachery called (.+)$/i.test(sentence)) return [stepWith([])("flipTrackerEpic")];
  // The Nine are Abroad: "Each player searches the encounter deck for a non-unique location and reveals it."
  if (/^Each player searches the encounter deck for (?:1|an?|one) non-unique location and reveals it$/i.test(sentence)) return [stepWith([])("eachPlayerRevealsLocation")];
  // The Siege of Erebor: "Create 4 "stages" from right (east) to left (west), and create a staging area in each."
  if ((match = /^Create (\d+) ["“]stages["”] from right \(east\) to left \(west\), and create a staging area in each$/i.exec(sentence))) return [stepWith([])("createStages", { count: Number(match[1]) })];
  // The Siege of Erebor: "Assign the main quest cards 2A, 3A, 4A, and 5A to the stages from east to west, in that order (so that The Eastern Defenses is assigned to the eastmost stage)."
  if (/^Assign the main quest cards 2A, 3A, 4A, and 5A to the stages from east to west, in that order \(so that .+ is assigned to the eastmost stage\)$/i.test(sentence)) {
    const stages = names.cards.filter((card) => card.type === "quest" && /^[2-5]A$/.test(card.stage ?? "")).map((card) => card.code);
    return stages.length !== 4 ? null : [stepWith(stages)("assignMainQuests")];
  }
  // The Siege of Erebor: "Resolve the "when revealed" effects on quest cards 2A, 3A, 4A, and 5A, in that order, and then turn them over."
  if (/^Resolve the ["“]when revealed["”] effects on quest cards 2A, 3A, 4A, and 5A, in that order, and then turn them over$/i.test(sentence)) {
    // The cards those effects set: stage 2A puts Hold the North and Eastern Assault into play, 3A the active location (The Desolation of Smaug), 4A City Walls and Iron Hills Reinforcements into the staging area, 5A Gate of Erebor aside.
    const effects = ["Hold the North", "Eastern Assault", "The Desolation of Smaug", "City Walls", "Iron Hills Reinforcements", "Gate of Erebor"].flatMap((title) => named(title));
    return effects.length !== 6 ? null : [stepWith(effects)("resolveMainQuests")];
  }
  // The Siege of Erebor: "Then, turn this card over."
  if (/^(?:Then, )?turn this card over$/i.test(sentence)) return [stepWith([])("turnQuestOver")];
  return null;
}
