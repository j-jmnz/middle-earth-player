// What the briefing's Deal bar says (docs/design-system.md, Briefing). The validator's sentences are worded for the rules, with a card's
// collector code; the bar shows them without codes, and words the missing Ring-bearer as the seat that needs one rather than
// naming the first hero. Pure, so a test reads it.
import { shownNameOf, type ShownName } from "../../play/cards/spanish/card-names.ts";
import type { Problem } from "../../campaign/briefing";
import { COUNSEL } from "../../play/words/scenarios/aflame";
import { ruleSource } from "../rules/glossary";
import { wordsNow, type Words } from "../../ui/words";
import { fallenWords } from "./seat-state";

// The rule name the briefing gives a missing Ring-bearer (src/campaign/briefing.ts, RULE_OF).
const NO_RING_BEARER = "A Ring-bearer is required";
// The rule name and sentence of a fallen hero in the loadout (src/campaign/briefing.ts, loadoutProblems): the bar says what to do, as the seat does.
const FALLEN = "A fallen hero cannot start";
const FALLEN_NAME = /^(.+) is a fallen hero and cannot start\.$/;
// The rule name and sentence of a seat with no saved deck (src/campaign/briefing.ts): the sentence says the seat in the table's language.
const NO_DECK = "Choose a deck";
const NO_DECK_SEAT = /^Choose a saved deck for seat (\d+)\.$/;

/** A validator sentence as the Deal bar shows it. */
export function problemWords(problem: Problem, w: Words = wordsNow()): string {
  if (problem.rule === NO_RING_BEARER) return w.dealNeedsRingBearer;
  const fell = problem.rule === FALLEN ? FALLEN_NAME.exec(problem.message) : null;
  if (fell?.[1]) return `${fallenWords([fell[1]], w)}.`;
  const noDeck = problem.rule === NO_DECK ? NO_DECK_SEAT.exec(problem.message) : null;
  if (noDeck?.[1]) return w.dealNeedsDeck({ seat: Number(noDeck[1]) });
  // A collector code goes; a rule span id ("mec109.the-fellowship-sphere") becomes the book and page a player can open.
  return problem.message.replace(/ \(\d{5,6}[A-Za-z]?\)/g, "").replace(/\(([a-z0-9-]+\.[a-z0-9-]+)\)/g, (whole, id: string) => {
    const source = ruleSource(id);
    return source ? `(${source})` : whole;
  });
}

/** The lines the Deal bar shows for what still stops the deal: each rule broken, in danger; then a deck not chosen yet, which is only the next step, so it is muted, and one line serves when two seats need one. A small phone shows the first line alone. */
export function dealLines(problems: readonly Problem[], w: Words = wordsNow()): { text: string; tone: "danger" | "muted" }[] {
  const open = problems.filter((problem) => problem.rule === NO_DECK);
  const broken = problems.filter((problem) => problem.rule !== NO_DECK).map((problem) => ({ text: problemWords(problem, w), tone: "danger" as const }));
  const first = open[0];
  if (!first) return broken;
  return [...broken, { text: open.length > 1 ? w.dealNeedsDecks : problemWords(first, w), tone: "muted" }];
}

/** The sentence over Deal: only a warning, that Deal drops the scenario already open; null when Deal just starts one. */
export function dealSentence(dropsOpen: boolean, w: Words = wordsNow()): string | null {
  return dropsOpen ? w.dealDropsOpen : null;
}

/** The Action line of a card's printed text ("Action: Choose and discard 3 cards ..."), or null when it has none. */
export function actionLine(text: string | null | undefined): string | null {
  return text?.split("\n").find((line) => line.startsWith("Action:")) ?? null;
}

/** What a boon gives the hero it is attached to ("Attached hero gains the Lore resource icon."), or null when its text says nothing of the kind. */
export function gainLine(text: string | null | undefined): string | null {
  return text?.split("\n").find((line) => line.startsWith("Attached hero gains")) ?? null;
}

/**
 * What a campaign card's Setup choice says at the briefing: the sentence under "Seat N chooses" and the line the Deal bar gives while the choice
 * is unanswered. The Oath's choice (41050:A:2) is of Adaptation boons, which join the Campaign Pool; any other choice is a card.
 * `nameOf` gives the English name, which the choice is told by; `shown` what the words call the card.
 */
export function needWords(seat: number, options: readonly string[], traitsOf: (code: string) => readonly string[], nameOf?: (code: string) => string, w: Words = wordsNow(), shown: ShownName = shownNameOf(null)): { intro: string | null; waiting: string; cardWord: string } {
  const codes = options.filter((option) => option !== "skip").map((option) => option.split(">")[0] ?? "");
  // One card for a hero of the seat: a pool card whose Setup attaches it to a hero (pool-cards/boon-choices.ts), its sentence the checklist's note.
  const [only] = codes;
  if (only != null && codes.every((code) => code === only) && options.every((option) => option.includes(">"))) {
    return { intro: null, waiting: w.needHeroFor({ card: nameOf ? shown(only, nameOf(only)) : w.needTheCard, seat: seat + 1 }), cardWord: w.needCardHeading };
  }
  const adaptation = codes.length > 0 && codes.every((code) => traitsOf(code).includes("Adaptation"));
  // Raid on the Grey Havens (11182:A:2): each player may take one Galdor's Counsel into hand; it joins the Campaign Pool only if the scenario is won.
  const counsel = codes.length > 0 && nameOf != null && codes.every((code) => nameOf(code) === COUNSEL);
  const card = counsel ? shown(codes[0] ?? "", COUNSEL) : COUNSEL;
  return {
    intro: adaptation ? w.needAdaptationIntro : counsel ? w.needCounselIntro({ card }) : null,
    waiting: adaptation ? w.needWaitingAdaptation({ seat: seat + 1 }) : counsel ? w.needWaitingCounsel({ card, seat: seat + 1 }) : w.needWaitingCard({ seat: seat + 1 }),
    // The heading over the cards when the choice is of a card for a hero.
    cardWord: adaptation ? w.needBoonHeading : w.needCardHeading,
  };
}

