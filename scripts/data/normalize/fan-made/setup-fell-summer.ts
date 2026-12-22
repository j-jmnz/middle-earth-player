import { namedBy, stepWith } from "../setup-names.ts";
import type { NameIndex, SetupClause } from "../setup-text.ts";

// Rules: the Setup of the stage 1A cards of A Long-extended Party's Fell Summer (docs/scenarios/fell-summer.md, Data). Each pattern is quoted from a Setup line (data/printed/fell-summer.json), names the cards it moves,
// and returns null for a sentence it does not read (or whose card names find no card), so the scenario stays unbuilt and a name is never dropped silently. The steps only record what the Setup says; the engine half runs them.
export function readFellSummer(sentence: string, names: NameIndex): SetupClause[] | null {
  const named = namedBy(names);
  const withTrait = (trait: string, type: (type: string) => boolean): string[] => names.cards.filter((card) => type(card.type) && card.traits.includes(trait)).map((card) => card.code);
  const step = (kind: Parameters<ReturnType<typeof stepWith>>[0], codes: string[], extra: Partial<Extract<SetupClause, { kind: "step" }>> = {}): SetupClause[] | null => (codes.length === 0 ? null : [stepWith(codes)(kind, extra)]);
  let match: RegExpExecArray | null;

  // Pies for the Party: "Add 1 copy of The East Road to the staging area (2 instead if there are 3 or more players)."
  if ((match = /^Add (\d+) copy of (.+?) to the staging area \((\d+) instead if there are (\d+) or more players\)$/i.exec(sentence))) {
    const codes = named(match[2]);
    return codes.length === 0 ? null : [{ kind: "stage", codes, perPlayer: null, count: Number(match[1]), many: { count: Number(match[3]), from: Number(match[4]) } }];
  }
  if ((match = /^Each player searches the encounter deck for a copy of (.+?) and engages it$/i.exec(sentence))) return step("eachPlayerEngagesCopy", named(match[1]));
  if ((match = /^Each player randomly selects a (\w+) objective and puts it into play under their control with (\d+) resource tokens on it$/i.exec(sentence))) return step("takeRandomFoodObjective", withTrait(match[1] ?? "", (type) => type === "objective"), { count: Number(match[2]) });
  // Sundown on the Shire.
  if (/^Create the Wolf deck \(see rules\)$/i.test(sentence)) return step("buildWolfDeck", names.cards.filter((card) => card.type === "enemy" && card.traits.includes("Wolf") && card.name !== "Packleader").map((card) => card.code));
  if (/^Each player takes control of a random Chicken objective$/i.test(sentence)) return step("takeRandomChicken", withTrait("Chicken", (type) => type === "objective" || type === "objective-ally"));
  if ((match = /^Add (.+?) to the staging area and choose when to leave: After Breakfast: Deal \d+ damage to each hero and exhaust \d+ hero each player controls$/i.exec(sentence))) {
    const codes = named(match[1]);
    return codes.length === 0 ? null : [{ kind: "stage", codes, perPlayer: null, count: 1 }, stepWith(codes)("chooseDeparture")];
  }
  // The other two departure times of the same choice, which the printed Setup lists as sentences of their own.
  if (/^After Second Breakfast: Flip Morning to Midday$/i.test(sentence) || /^After Luncheon: Each player may trade their Chicken objective for another .+ and put a card in their hand into play$/i.test(sentence) || /^Flip Morning to Midday and place \d+ resource token on it$/i.test(sentence)) return [];
  // Secrets of the Old Forest.
  if (/^Each player adds a different non-unique location to the staging area$/i.test(sentence)) return [{ kind: "eachPlayerAddsLocation", count: 1 }];
  // Strange News in Bree.
  if (/^Search the encounter deck for the \d+ Scheme side quests, shuffle them together, and place them next to the quest deck$/i.test(sentence)) return step("buildSchemeDeck", withTrait("Scheme", (type) => type === "encounter-side-quest"));
  if (/^This is the Scheme Deck$/i.test(sentence)) return [];
  if ((match = /^Place (.+?) aside, out of play$/i.exec(sentence))) {
    const codes = named(match[1]);
    return codes.length === 0 ? null : [{ kind: "aside", codes, allCopies: false }];
  }
  if ((match = /^Add (.+?) to the staging area, (.+?) side faceup, and place (\d+) progress tokens on it$/i.exec(sentence))) {
    const codes = named(match[1]);
    return codes.length === 0 ? null : [{ kind: "stage", codes, perPlayer: null, count: 1 }, stepWith(codes)("placeProgressOn", { count: Number(match[3]) })];
  }
  // Fangs in the Dark.
  if (/^Create the Bree-landers deck and the play area containing Wolfsbane Jack \(see rules\)$/i.test(sentence)) return step("buildBreeLandersDeck", names.cards.filter((card) => card.encounterSet === "Bree-landers").map((card) => card.code));
  if ((match = /^Each player \(including the Bree-landers\) searches the encounter deck for a copy of (.+?) and adds it to the staging area$/i.exec(sentence))) return step("eachPlayerAddsCopy", named(match[1]));
  // The Brandywine Pursuit.
  if ((match = /^Each player takes control of 1 copy of (.+?) and places (\d+) resource tokens on it$/i.exec(sentence))) return step("takeRaft", named(match[1]), { count: Number(match[2]) });
  if ((match = /^The first player takes control of (.+?) \((.+?) side faceup\)$/i.exec(sentence))) return step("takeControl", named(match[1]));
  if (/^Create the River deck \(see rules\) and set it next to the quest deck$/i.test(sentence)) return step("buildRiverDeck", withTrait("Main Current", (type) => type === "location"));
  if (/^Shuffle the encounter deck and discard cards until .+ Brigand enemies are discarded$/i.test(sentence)) return [stepWith([])("discardUntilBrigands")];
  return null;
}
