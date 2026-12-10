// A feat's condition printed as English (docs/plans/achievements-and-feats.md, The catalogue and the judge), the way `pnpm effects render` prints a record: a test holds the
// English equal to the feat's description, so a change to the logic that the words do not follow fails. A form this file has no words for throws, so no condition is
// left unread. Numbers one to nine are words and larger ones are digits, as in the descriptions. Pure.
import type { Feat } from "./catalogue.ts";
import type { Check, Condition, CountFact } from "./conditions.ts";

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

/** A number in a description: one to nine in words, the rest in digits. */
export function numeral(n: number): string {
  return n >= 1 && n <= 9 ? (WORDS[n] ?? String(n)) : String(n);
}

const capital = (word: string): string => word.slice(0, 1).toUpperCase() + word.slice(1);

// What a check says. A `lead` opens the sentence (the highest priority wins); a `tail` follows it; `won` leads with "Win a scenario" unless a tail follows, which then reads "Win with ...".
type Phrase = { lead: string; priority: number } | { tail: string };

const FACTS: Record<CountFact, (n: number) => string> = {
  bestMargin: (n) => `Quest successfully by ${n} or more`,
  mostAttackers: (n) => `Destroy an enemy with one attack by ${numeral(n)} or more characters`,
  mostInCombat: (n) => `Destroy ${numeral(n)} enemies in one combat phase`,
  cleanMost: (n) => `Defend ${numeral(n)} attacks in one round with no damage to a defender`,
  explored: (n) => `Explore ${numeral(n)} locations in one game`,
  biggestAttack: (n) => `Destroy an enemy with one attack of ${n} or more`,
};

function phraseOf(check: Check): Phrase {
  switch (check.check) {
    case "finished":
      return { lead: "Finish a game, won or lost", priority: 3 };
    case "won":
      return { lead: "Win a scenario", priority: 1 };
    case "difficulty":
      return { lead: `Win a ${check.is} game`, priority: 2 };
    case "firstOfCampaign":
      return { lead: "Win the first scenario of a campaign", priority: 2 };
    case "endTrait":
      return { lead: `Win a game with a ${check.trait} enemy in play at the end`, priority: 2 };
    case "committed":
      return { lead: `Quest successfully with ${numeral(check.exactly)} character committed`, priority: 3 };
    case "fact":
      return { lead: FACTS[check.fact](check.atLeast), priority: 3 };
    case "coveredEveryPlayer":
      return { lead: "Defend an attack against each player with the same character in one combat phase", priority: 3 };
    case "notPrebuilt":
      return { tail: "with a deck you built, imported or changed" };
    case "heroesOnlySphere":
      return { tail: `with only ${capital(check.sphere)} heroes` };
    case "heroesOnlyTrait":
      return { tail: `with only ${check.trait} heroes` };
    case "oneSphere":
      return { tail: "with heroes of one sphere only" };
    case "heroesNamed":
      return { tail: `with ${check.names.slice(0, -1).join(", ")} and ${check.names.at(-1)} among your heroes` };
    case "sharedTrait":
      return { tail: `with ${numeral(check.min)} or more heroes who all share a trait` };
    case "threatEach":
      return { tail: `with each player's threat at ${check.atMost} or lower` };
    case "threatAny":
      return { tail: `with a player's threat at ${check.atLeast} or higher` };
    case "noCharacterLost":
      return { tail: "with no character of yours destroyed" };
    case "noHeroLost":
      return { tail: "with no hero destroyed" };
    case "heroesLeft":
      return { tail: `with ${numeral(check.exactly)} hero left in play` };
    case "rounds":
      return { tail: `in ${numeral(check.atMost)} rounds or fewer` };
  }
}

function runSentence(checks: readonly Check[]): string {
  const phrases = checks.map(phraseOf);
  const leads = phrases.flatMap((phrase) => ("lead" in phrase ? [phrase] : []));
  const tails = phrases.flatMap((phrase) => ("tail" in phrase ? [phrase.tail] : []));
  const best = leads.reduce((a, b) => (b.priority > a.priority ? b : a), { lead: "", priority: 0 });
  if (best.lead === "") throw new Error("A run condition with no lead check has no words");
  const lead = best.priority === 1 && tails.length > 0 ? "Win" : best.lead;
  return [lead, ...tails].join(" ");
}

function countSentence(of: "runs" | "decks" | "heroes" | "scenarios", checks: readonly Check[], n: number): string {
  const nightmare = checks.some((check) => check.check === "difficulty");
  if (of === "runs" && !nightmare) return `Win ${numeral(n)} games`;
  if (of === "decks" && !nightmare) return `Win with ${numeral(n)} different decks`;
  if (of === "heroes" && !nightmare) return `Win with ${numeral(n)} different heroes`;
  if (of === "scenarios" && nightmare) return `Win ${numeral(n)} different Nightmare scenarios`;
  throw new Error(`No words for a count of ${of}`);
}

const EARLIER = {
  lostBefore: "Win a scenario that you lost before",
  betterScore: "Win a scenario again with a better score than your best",
  otherHeroes: "Win a scenario again with no hero of your earlier win",
  sameHeroesNormalAndNightmare: "Win a scenario in Normal and in Nightmare with the same heroes",
} as const;

function coverSentence(scope: "eachGroup" | "oneGroup" | "set", groups: "cycles" | "cyclesAndCampaigns", nightmare: boolean): string {
  const kind = nightmare ? "Nightmare scenario" : "scenario";
  if (scope === "eachGroup" && groups === "cyclesAndCampaigns" && !nightmare) return "Win one scenario of each cycle and campaign of the set";
  if (scope === "oneGroup") return `Win every ${kind} of one ${groups === "cycles" ? "cycle" : "cycle or campaign"}`;
  if (scope === "set") return `Win every ${kind} of the set`;
  throw new Error("No words for this cover");
}

function logSentence(test: "completed" | "noFallen" | "sameHeroes", campaigns: "any" | "all" | { ids: readonly string[]; label: string }): string {
  if (campaigns === "any") {
    if (test === "completed") return "Complete a campaign";
    return test === "noFallen" ? "Complete a campaign with no fallen hero" : "Complete a campaign with the heroes you began it with";
  }
  if (test !== "completed") throw new Error("No words for this log test");
  return campaigns === "all" ? "Complete every campaign of the set" : `Complete the ${numeral(campaigns.ids.length)} campaigns of ${campaigns.label}`;
}

const ALL = { slayer: "Earn every other Slayer feat", kindred: "Earn every other Kindred feat", set: "Earn every other feat of the first set, the Nightmare, Slayer and Kindred families included" } as const;

/** A condition as one English sentence. `multiplier` is the feat's count. */
export function renderCondition(condition: Condition, multiplier: number): string {
  switch (condition.form) {
    case "run":
      return `${runSentence(condition.checks)}.`;
    case "count":
      return `${countSentence(condition.of, condition.checks, multiplier)}.`;
    case "destroy":
      return multiplier === 1 ? `Destroy a ${condition.trait} enemy.` : `Destroy ${numeral(multiplier)} ${condition.trait} enemies.`;
    case "earlier":
      return `${EARLIER[condition.relation]}.`;
    case "cover":
      return `${coverSentence(condition.scope, condition.groups, condition.nightmare)}.`;
    case "log":
      return `${logSentence(condition.test, condition.campaigns)}.`;
    case "printedList":
      return "Complete every achievement of one printed list.";
    case "all":
      return `${ALL[condition.of]}.`;
  }
}

/** A feat's condition as English. */
export function renderFeat(feat: Feat): string {
  return renderCondition(feat.condition, feat.multiplier);
}
