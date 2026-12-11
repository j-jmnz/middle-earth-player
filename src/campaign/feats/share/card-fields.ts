// What a game card and a family card say (leaf of src/campaign/feats/share). The caller turns a finished game, or one family of the Feats screen, into these in plain words, as it turns a feat into `ShareFields`.
// A game card shows the result, the scenario, the score and rounds, the heroes and the feats the game earned; a family card shows one family's badges and its own count, never a total across families.
import { SHARE_WORDS, type ShareDay, type ShareFields, type ShareGame } from "./fields.ts";

/** A feat on a card: the key of its badge picture and its name. */
export type CardFeat = { badge: string; name: string };
/** A feat of a family card: earned ones are drawn in colour, the others dimmed. */
export type FamilyFeat = CardFeat & { earned: boolean };

/** How the game ended: a win, a loss, or an end that is neither (a scenario that ends when its last player falls and goes on). */
export type GameOutcome = "won" | "lost" | "ended";

export type GameFields = {
  kind: "game";
  outcome: GameOutcome;
  /** The scenario, the seats' heroes, the mode, the difficulty and the rounds, as a feat's card holds them. */
  game: ShareGame;
  /** The score of a win; null for a loss, which has none. */
  score: number | null;
  /** The feats the game earned, in the order earned; none for a game that earned none. */
  feats: CardFeat[];
  /** The day the game ended. */
  endedOn: ShareDay;
};

export type FamilyFields = {
  kind: "family";
  /** The family's word as the Feats screen says it ("Silver"). */
  label: string;
  /** The family's subtitle ("Many paths"). */
  subtitle: string;
  /** Every feat of the family, in the catalogue's order, with whether the player holds it. */
  feats: FamilyFeat[];
  /** The day the card was made. */
  madeOn: ShareDay;
};

/** Everything the card can show: a feat, a printed achievement, a game or a family. */
export type ShareCard = ShareFields | GameFields | FamilyFields;

export const CARD_WORDS = {
  outcome: { won: "VICTORY", lost: "DEFEAT", ended: "THE END" } satisfies Record<GameOutcome, string>,
  outcomeText: { won: "Victory", lost: "Defeat", ended: "The end" } satisfies Record<GameOutcome, string>,
  scoreLabel: "SCORE",
  roundsLabel: "ROUNDS",
  featsLabel: "FEATS EARNED",
  earned: "Earned",
  notEarned: "Not earned",
} as const;

/** "Score 164": the score as a plain line, when the labelled rows have no room. */
export const scoreWords = (score: number): string => `Score ${score}`;

/** "and 3 more": the feats of a game that the card has no room to show. */
export const moreWords = (n: number): string => `and ${n} more`;

/** A family's count, "7 of 18 earned": its own feats only, never a total across the families. */
export function familyCount(f: FamilyFields): { earned: number; total: number; words: string } {
  const earned = f.feats.filter((feat) => feat.earned).length;
  return { earned, total: f.feats.length, words: `${earned} of ${f.feats.length} ${CARD_WORDS.earned.toLowerCase()}` };
}

/** The day printed in the foot. */
export function cardDay(card: ShareCard): ShareDay {
  if (card.kind === "game") return card.endedOn;
  if (card.kind === "family") return card.madeOn;
  return card.earnedOn;
}

/** The card's brand line, one word for all kinds. */
export const BRAND = SHARE_WORDS.brand;
