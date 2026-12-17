import { stepWith } from "../setup-names.ts";
import type { NameIndex, SetupClause } from "../setup-text.ts";

// Rules: the Setup of the stage 1A cards of A Long-extended Party's standalone scenarios (docs/scenarios/alep-standalone-scenarios.md): The Scouring of the Shire, The Nine are Abroad and The Siege of Erebor.
// Each pattern is quoted from a Setup line (data/printed/alep-standalone-scenarios.json), names the cards it moves, and returns null for a sentence it does not read (or whose card names find no card),
// so the scenario stays unbuilt and a name is never dropped silently. The steps only record what the Setup says; the engine half of each scenario runs them.
export function readAlepStandaloneScenarios(sentence: string, names: NameIndex): SetupClause[] | null {
  let match: RegExpExecArray | null;
  const named = (phrase: string | undefined): string[] => names.codesOf(phrase ?? "");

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
