// The shapes of the choice sheets the table shows, and the words for an effect's timing. Data only: sheets.ts maps the
// engine's open window to one of these, bar-sheets.ts builds the sheets the bar opens and the intents a sheet sends.
import type { Effect } from "../../catalog/boundary.ts";
import type { PlayerIntent } from "../../rules/engine/reduce.ts";

import type { IconName } from "../../ui/icon-map.ts";
import type { PlaceMark } from "../store/island-place.ts";
import type { ZoneId } from "../store/selectors.ts";
import type { PayRequest } from "./pay.ts";

export type SheetNames = {
  // A card instance by id, as the player reads it.
  card: (cardId: string) => string;
  // The printed line a ledger line id names, or null when the ledger has none.
  line: (lineId: string) => string | null;
  // A card's catalog text by code, for a card the ledger does not hold (what is not applied is read from it).
  text?: (code: string) => string | null;
  // The real name of a card lying on its Lost Island side, for the look that shows its facedown side (dcce.uncharted); `card` says Lost Island.
  facedown?: (cardId: string) => string;
  // The name of a card's first pack by code ("Core Set"), which tells apart the heroes of one title a collection offers.
  pack?: (code: string) => string | null;
};

// A number the engine computed, shown with the game's icon beside it (willpower on a commit, defense on a defender).
export type SheetStat = { icon: IconName; value: number; word: string };

// `mark`: a number drawn on the option's card while the pick is open (the damage a defender would take), in danger when
// it destroys the card.
export type OptionMark = { icon: IconName; value: number; danger: boolean };

// `place`: a location of the Island Map where the marker stands, drawn as a small 5 × 3 glyph with the location lit (island-place.ts).
// `detail`: the printed words under the row's name (the Forced effects a card brings to the order window, with what each order does).
// `zone`: the option is this zone of the table, not a card (zone-pick.ts).
export type SheetOption = { id: string; label: string; code: string | null; detail?: string; stats?: readonly SheetStat[]; mark?: OptionMark; place?: PlaceMark; zone?: ZoneId };

// `caution`: what confirming this option costs that the player may not expect (a hero destroyed and the game lost). The
// confirm then arms on its first tap and the line above it says this (docs/design-system-table.md, Two taps). `confirm`: the primary's word while this option is the one picked ("Pass" over "Swap").
export type PickOption = SheetOption & ({ intent: PlayerIntent } | { next: Sheet }) & { caution?: string; confirm?: string };

// An option the rules do not allow now, shown with the reducer's reason so the player sees why it is missing.
export type Unavailable = { id: string; label: string; code: string | null; reason: string };

// `caution` on an alternative that sends an intent: the armed line says it in place of "Tap again" (the game lost).
export type Alternative = { label: string; intent: PlayerIntent; caution?: string } | { label: string; next: Sheet };

export type PickSheet = {
  kind: "pick";
  // The engine's numbers for the moment, with their icons (the attack in a defense).
  stats?: readonly SheetStat[];
  key: string;
  step: string;
  title: string;
  note: string | null;
  // The printed line a Choose or a Pick note ends with (the card's own words, after the sentence that asks); the quest advance screen on a short phone sets it below the rows (quest-advance-view.tsx).
  printed?: string | null;
  // The asks entry said its sentence alone (words/asks.ts `bare`): the stage sheet carries the printed paragraph, so a short screen drops the stage detail line.
  bare?: true;
  // What a screen reader hears in place of `note`, where the note names a glow or a drag; read only under useReaderMode (use-table-choice.ts).
  readerNote?: string | null;
  // The action the primary button names with the chosen option ("Defend with" Sam).
  verb: string;
  // A fixed primary label when an option is a whole sentence (a branch of a Choose), in place of verb and option.
  confirm?: string;
  options: readonly PickOption[];
  // Options the rules refuse now, with the reason (Weathertop's unpayable Travel cost).
  unavailable?: readonly Unavailable[];
  // The one filled action when the sheet has no options to choose among (Keep, Done).
  primary: { label: string; intent: PlayerIntent } | null;
  alternative: Alternative | null;
  // The primary confirms a card the player already picked on the table (Play Gandalf), so it needs no second tap.
  selectionMade?: boolean;
  // Cards the moment is about that the player may want to read first (the top of the encounter deck under Look).
  about?: readonly string[];
  // A warning the confirm repeats before it sends, whatever is picked: the primary arms on its first tap.
  caution?: string;
  // The cards a Sailing test looked at, listed read-only on the dock's List (docs/design-system-table.md, The Sailing test).
  look?: readonly LookRow[];
};

// A card a Sailing test looked at, with the success symbols its ledger side prints (sea-sheets.ts).
export type LookRow = { id: string; code: string; name: string; success: number };

export type MultiBuild = { kind: "Commit" } | { kind: "CommitHide" } | { kind: "CommitFortitude" } | { kind: "CommitEscape" } | { kind: "attack"; enemyId: string };

// What a Fortitude commit sheet needs to arm a commit that fails the test for certain: the icons already added, the Willpower of each hero a row offers and what failing costs (readouts/fortitude.ts).
export type CommitCheck = { added: number; willpower: Readonly<Record<string, number>>; fails: readonly string[] };

export type MultiSheet = {
  kind: "multi";
  stats?: readonly SheetStat[];
  key: string;
  step: string;
  title: string;
  note: string | null;
  // What a screen reader hears in place of `note`, where the note names a glow or a drag; read only under useReaderMode (use-table-choice.ts).
  readerNote?: string | null;
  verb: string;
  options: readonly SheetOption[];
  build: MultiBuild;
  allowEmpty: boolean;
  preselected: readonly string[];
  alternative: Alternative | null;
  // A Fortitude commit: the confirm arms, naming the failure, while the heroes picked cannot pass (table-choice.ts).
  fortitude?: CommitCheck;
  // A Hide X test (X above 0) or an Escape test: the confirm of no one committed arms, naming the failure that makes certain (table-choice.ts).
  emptyCaution?: string;
  // The armed line of an attack that can lose the game (Morgahk destroyed with Wild Steeds not ahead): the confirm arms on a first tap with a character picked.
  caution?: string;
  // The caution arms only while the characters picked deal damage: their attack strengths against the enemy's Defense, which counts 0 when the enemy does not count it (`defense` is then 0) or when the one character picked is in `uncounted` (an attacker that ignores it while attacking alone, `countsDefense`) (the Escort of The Gap of Rohan, whose warning is about the damage).
  cautionOver?: { defense: number; strengths: Readonly<Record<string, number>>; uncounted: readonly string[] };
};

export type DistributePurpose =
  | { kind: "archery" }
  | { kind: "play"; cardId: string; hostId: string | null }
  | { kind: "trigger"; cardId: string; effectId: string; cancels?: true };

export type DistributeSheet = {
  kind: "distribute";
  key: string;
  step: string;
  title: string;
  note: string;
  // What a screen reader hears in place of `note`, where the note names a glow or a drag; read only under useReaderMode (use-table-choice.ts).
  readerNote?: string;
  total: number;
  exact: boolean;
  // The most an X cost may take in all (MaxX): the rows stop adding once the shares reach it.
  cap?: number;
  options: readonly (SheetOption & { max: number })[];
  purpose: DistributePurpose;
  // How many different heroes' pools pay (PayDistinctHeroes): at least `min` (01036:A:1), at most `max`.
  distinct?: { min?: number; max?: number };
  // A warning the confirm repeats before it sends (an attachment whose text the app does not apply): Play arms first.
  caution?: string;
};

// `caution`: the armed line of the Use button when using it can lose the game (the campaign card of The Ghost of Framsburg raising every player's threat to 50): the first tap arms it, the second uses it.
// `cancels`: the row cancels the effect it is about by paying (a cancel offer, pay.ts): its buttons say Pay to prevent and Pay, not Use.
export type TriggerOption = SheetOption & { effectId: string; cardId: string; timing: string; text: string | null; pay: PayRequest | null; caution?: string; cancels?: true };

export type HideNumbers = { x: number; threat: number; willpower: number; committed: readonly string[] };

export type TriggerSheet = {
  kind: "trigger";
  key: string;
  step: string;
  title: string;
  // The card the moment is about, so the sheet can name it and the inspect route can open it.
  sourceId: string | null;
  // Cards the Read button may open, first one first, where more than the source is the moment's subject (a burgle window: the revealed card, then the card that makes the attempt).
  about?: readonly string[];
  timing: string;
  note: string | null;
  // What a screen reader hears in place of `note`, where the note names a glow or a drag; read only under useReaderMode (use-table-choice.ts).
  readerNote?: string | null;
  // The sentence of `note` that says how to answer, left out while Beginner hints is off (dock/words.ts, notedHeader).
  howTo?: string | null;
  options: readonly TriggerOption[];
  // The window inside a test (playable/test-window-sheet.ts) also plays cards from hand: those that can be played and paid for now, and those the engine offers that their cost or their host stops.
  plays?: readonly SheetOption[];
  unpaid?: readonly string[];
  // The pass button's word, or null when the window cannot be passed.
  pass: string | null;
  // The ability already picked: the player tapped a card that has only this one.
  preselect?: string;
  // What the armed Pass says when passing leaves something undone for good ("Tap again: Wormsbane stays Broken and the game cannot be won."): the Pass then asks twice.
  passCaution?: string;
};

// `step` is the eyebrow (Resolution only when a campaign card has one); `action` labels the button that leaves the table
// for the outcome screen.
export type OutcomeSheet = { kind: "outcome"; key: string; result: "won" | "lost"; step: string; title: string; note: string; action: string };

/**
 * An ordinary action window, answered on the table: the cards that can be played or used now glow, the quest commit is built
 * by tapping characters, and Pass closes the window.
 */
export type WindowSheet = {
  kind: "window";
  key: string;
  step: string;
  title: string;
  note: string | null;
  // What a screen reader hears in place of `note`, where the note names a glow or a drag; read only under useReaderMode (use-table-choice.ts).
  readerNote?: string | null;
  // The sentence of `note` that says how to answer ("Tap a glowing card to use it."): left out while Beginner hints is off (dock/words.ts, notedHeader).
  howTo?: string | null;
  // This window's Pass loses the game (`armed` says why): One tap does not send it, and the table never passes the window for the player.
  loses?: true;
  // The quest commit in the commit window: a tap on a character puts it in or takes it out.
  commit: MultiSheet | null;
  // Cards the player can play and pay for now, from the hand, the top of the deck or the discard pile: they glow.
  plays: readonly string[];
  // Cards the engine offers that the pools cannot pay for, or that no card can take (play-stop.ts): they do not glow, and their preview says why.
  unpaid: readonly string[];
  // The Actions the rules allow now.
  triggers: readonly TriggerOption[];
  // A commit window that still owes a hero a quest commitment (A Fell Dread): who and which card, said by the dock. The window has no Pass then (null below), and the dock's primary waits for a pick.
  mustCommit?: string;
  // The pass button's word, what passing does, and what the armed button says before the second tap; null where passing is not legal.
  pass: string | null;
  passNote: string | null;
  armed: string | null;
  // Set when passing ends the player's phase rather than one window (planning): the dock draws Pass in gold (DockReach, table-choice.ts).
  passReach?: "phase";
};

export type Sheet = PickSheet | MultiSheet | DistributeSheet | TriggerSheet | OutcomeSheet | WindowSheet;

export const TIMING_WORDS: Readonly<Record<Effect["timing"], string>> = {
  setup: "Setup",
  forced: "Forced",
  triggered: "Forced",
  whenRevealed: "When revealed",
  response: "Response",
  action: "Action",
  shadow: "Shadow",
  constant: "Constant",
  questResolution: "Quest resolution",
  campaignSetup: "Setup",
  resolution: "Resolution",
  travel: "Travel",
  engagement: "Engagement",
  beginningOfPhase: "Beginning of phase",
  endOfPhase: "End of phase",
  endOfRound: "End of round",
};
