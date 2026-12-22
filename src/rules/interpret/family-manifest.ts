// What a mechanic family adds to the rules: the runner of its verbs (docs/architecture.md, Mechanic families). Each
// src/rules/families/<family>/index.ts exports one `manifest`; src/rules/families/index.ts lists them in play order.
import type { Amount, Condition, Effect, Instruction, PickSpec } from "../../catalog/boundary.ts";
import type { EngineStep } from "../core/intents.ts";
import type { PrintedCard } from "../core/printed.ts";
import type { ScenarioState } from "../core/state.ts";
import type { AmountScope } from "./amounts.ts";
import type { Scope } from "./conditions.ts";
import type { ReduceContext } from "./interpret.ts";
import type { PickContext } from "./pick.ts";

/** The seat an instruction resolves for and the card whose effect it is. `chosen`: the target a player chose when the verb
 * asked for one (askTarget in choices.ts puts the instruction back with it). */
export type Focus = { seat: number; sourceId: string | null; chosen?: string };

/** Runs one instruction of its family's verbs, or returns null when the verb is not one of them. */
export type Runner = (state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]) => ScenarioState | null;

/** One step of the settle loop (src/rules/engine/machine.ts): returns a new state, or the same object when nothing changes. */
export type SettleHook = (state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]) => ScenarioState;

/** Where a family joins the settle loop. `before` and `after` run once per pass, around the core's own encounter deck refill (`before` first,
 * after the constant win check); `sweep` runs on the result of the core's sweeps while the game is neither lost nor failed. The order among
 * families is SETTLE_ORDER in src/rules/families/index.ts. */
export type SettleHooks = { readonly before?: SettleHook; readonly after?: SettleHook; readonly sweep?: SettleHook };

/** What traveling costs beyond the location's own Travel line: the instructions to resolve, in a frame of their own for `source` (the card whose rule charges it). */
export type TravelCharge = { readonly source: string; readonly instructions: readonly Instruction[] };

/** Traveling the families change: `may` lets the players travel although the active location stays; `reach` lists locations beyond staging
 * they may travel to (appended after the staged ones, when `may` holds or not: a family returns [] when it does not apply). `cost` is the charge
 * for traveling to `locationId`, or for declining to travel when it is null (the first family's charge wins); `forced` lists the staged locations the
 * players must travel to because they cannot pay a charge (appended after the core's own). `unpayable` is true for an instruction of a Travel line that the
 * players cannot pay now (rr.travel: they then cannot travel to that location). */
export type TravelHooks = {
  readonly may?: (state: ScenarioState, ctx: ReduceContext) => boolean;
  readonly reach?: (state: ScenarioState, ctx: ReduceContext) => readonly string[];
  readonly cost?: (state: ScenarioState, ctx: ReduceContext, locationId: string | null) => TravelCharge | null;
  readonly forced?: (state: ScenarioState, ctx: ReduceContext) => readonly string[];
  readonly unpayable?: (state: ScenarioState, instruction: Instruction, ctx: ReduceContext, locationId: string) => boolean;
  /** Whether the players may travel to this location although both active slots are taken or the one slot is: it becomes the second active location (Fisherman's Dock, 50223:A:2). Asked only when no slot is free. */
  readonly second?: (state: ScenarioState, locationId: string) => boolean;
  /** A rule that interrupts the travel to this location ("When the players would travel to Shrine to Morgoth, ...", 904701:A:3): the state after the interrupt's effects, or null when none applies. The travel then does not happen; the players choose again. */
  readonly divert?: (state: ScenarioState, ctx: ReduceContext, locationId: string, steps: EngineStep[]) => ScenarioState | null;
};

/** Whether a family bars playing a card, or putting it into play (`putting`), from the hand or by an effect: true bars it. Asked after the core's own bars. */
export type PlayHook = (state: ScenarioState, cardId: string, ctx: ReduceContext, how: PlayHow) => boolean;

/** What a play bar is asked about: `putting`, the card is put into play rather than played; `seat`, the player who plays or puts it into play. */
export type PlayHow = { readonly putting?: boolean; readonly seat?: number };

/** The words for a refused play that a family bars (the hook of `play` says whether; this one says why): null when the family does not bar the card. Asked where the refusal reason of a play is built. */
export type PlayReasonHook = (state: ScenarioState, cardId: string, ctx: ReduceContext) => string | null;

/** A family's note of an encounter card as it is revealed (the reveal frame's first step, before its When Revealed effects): returns a new state, or the same object. */
export type RevealHook = (state: ScenarioState, cardId: string, ctx: ReduceContext) => ScenarioState;

/** A filter predicate of a family: false takes the card out of the pick, true leaves the other predicates to decide. Runs after the core's. */
export type PickHook = (state: ScenarioState, id: string, spec: PickSpec, at: PickContext, ctx: ReduceContext) => boolean;

/** The cards a pick starts from, for a pick whose filter names a pool of the family's own (the cards captured underneath a card): the card ids, or null when the pick is not the family's. */
export type PoolHook = (state: ScenarioState, spec: PickSpec, asking: number, sourceId: string | null, ctx: ReduceContext) => string[] | null;

/** A condition kind of a family: true or false, or null when the condition is not the family's. Asked before the core's switch. */
export type ConditionHook = (state: ScenarioState, condition: Condition, scope: Scope, ctx: ReduceContext) => boolean | null;

/** An amount of a family, before the amount's `times`, `plus` and `limit`: a number, or null when the amount is not the family's. Asked before the core's reads. */
export type AmountHook = (state: ScenarioState, amount: Exclude<Amount, number>, scope: AmountScope, ctx: ReduceContext) => number | null;

/** A card attached to a host by AttachSelf: the family notes what it needs about the pair (the host's state at the moment it was attached). Returns a new state or the same object. */
export type AttachedHook = (state: ScenarioState, id: string, host: string, ctx: ReduceContext) => ScenarioState;

/** Who may attack and defend, and where an undefended attack's damage goes, for the families that change it (src/rules/combat/combat.ts, src/rules/engine/legal.ts).
 * `defense` and `attack` return why the character may not, or null; the first family with a reason wins. `undefended` returns the characters an undefended attack's
 * damage may go to instead of the heroes, or an empty list; `candidates` is the player's characters, read only when asked. The first non-empty answer wins.
 * `instead` replaces the combat damage an enemy attack is about to deal to a character ("if this attack would destroy an ally, ... instead"): the state it leaves once it has done the replacement (nothing more is dealt), else null; the first answer wins.
 * `damaged` is told what the damage of the enemy attack in progress did (`before` and `after` the damage) and returns the state it leaves (Venom, `poison`); every family's runs, in list order.
 * A hook that replaces the damage also takes its step out of `steps`, the intent's log, and adds its own (Protect the Villagers, `pelargir`). */
export type CombatHooks = {
  readonly defense?: (state: ScenarioState, defender: PrintedCard, cards: ReadonlyMap<string, PrintedCard>, defenderId: string) => string | null;
  readonly attack?: (state: ScenarioState, enemyId: string, attacker: PrintedCard, target: PrintedCard, attackerId: string, cards: ReadonlyMap<string, PrintedCard>) => string | null;
  readonly undefended?: (state: ScenarioState, candidates: () => readonly string[], cards: ReadonlyMap<string, PrintedCard>) => readonly string[];
  readonly instead?: (state: ScenarioState, enemyId: string, assigned: string, raw: number, ctx: ReduceContext, steps: EngineStep[]) => ScenarioState | null;
  readonly damaged?: (before: ScenarioState, after: ScenarioState, ctx: ReduceContext, steps: EngineStep[]) => ScenarioState;
};

/** Whether a family bars a seat from optionally engaging an enemy in the staging area (rr.optional-engagement): true bars it. Asked after the core's own bars, with the cards the game plays. */
export type OptionalEngageHook = (state: ScenarioState, enemyId: string, seat: number, cards: ReadonlyMap<string, PrintedCard>) => boolean;

/** What quest resolution measured (src/rules/quest/quest.ts resolveQuest): the committed Willpower and the total Threat in the staging area, and the seat when stages are separate. */
export type QuestTotals = { readonly willpower: number; readonly threat: number; readonly only?: number };

/** How a family changes what questing does with the totals (rr.step-3-4): returns the state it leaves when the family places the progress or the threat itself, or null to leave both to the core.
 * `canAdvance` is the core's gate on advancing; the first family with an answer wins. */
export type QuestResultHook = (state: ScenarioState, totals: QuestTotals, cards: ReadonlyMap<string, PrintedCard>, steps: EngineStep[], canAdvance: (state: ScenarioState) => boolean) => ScenarioState | null;

/** What an idle check of a player card's ability (src/rules/player/idle.ts) reads about the step it is on: the seat, the amount scope, the cards the last Pick of the effect may have chosen (`picked`: null before any Pick) and the seat of the event a Response answers. */
export type IdleFrame = { seat: number; scope: AmountScope; picked: readonly string[] | null; eventSeat?: number | undefined };

/** What the steps before the one checked leave behind: `short` (a Draw or a discard from the top of a deck found too few cards, so a "Then" part is not attempted) and `event` (the ability is an event's play, whose card is not yet in play). */
export type IdleMark = { short: boolean; event: boolean };

/** Whether one instruction of the family's verbs would change nothing as the table stands: true when it cannot change the game state, false when it can or the table cannot say, null when the verb is not the family's. The step's own condition is read by the caller. */
export type IdleHook = (state: ScenarioState, instruction: Instruction, sourceId: string, frame: IdleFrame, ctx: ReduceContext, mark: IdleMark) => boolean | null;

/** The cards an instruction of the family's verbs makes for the steps after it, as a Pick does (PlayFrom: the cards of its pick that could be played now), or null when the verb is not the family's. With any card the step can change the game. */
export type IdleCardsHook = (state: ScenarioState, instruction: Instruction, sourceId: string, frame: IdleFrame, ctx: ReduceContext) => readonly string[] | null;

/** Whether a family keeps the encounter discard pile from being shuffled back into an empty encounter deck now (resetEncounterDeck in verbs.ts): true holds the reset. Asked after the core's own checks; with no family answering true the reset runs as the rules read. */
export type DeckResetHook = { readonly hold?: (state: ScenarioState, ctx: ReduceContext) => boolean };

/** Why a family bars this seat from using an Action or Response (a player objective only the players that opted in use), or null: asked where a use is offered and where it is refused. */
export type TriggerBarHook = (state: ScenarioState, effect: Effect, sourceId: string, seat: number, ctx: ReduceContext) => string | null;

/** Where a family changes the round: `start` asks at the beginning of the round, before resources are collected (a family returns the state with its frame, or null when it asks nothing); `reveals` lists the seats that make the reveals of the staging step, in order, one seat for each card (null: the core's, one for each living seat). */
export type RoundHooks = {
  readonly start?: (state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]) => ScenarioState | null;
  readonly reveals?: (state: ScenarioState) => readonly number[] | null;
};

export type RulesFamily = {
  /** The folder name, which is also the catalog file name in src/catalog/families. */
  readonly name: string;
  /** Every verb `run` answers, so a test can check them against the verbs the catalog side declares. */
  readonly verbs: readonly Instruction["verb"][];
  readonly run: Runner;
  /** Asked before any family's `run` for every instruction: a state means the family took the instruction in place of the verb's own run, null leaves it to the verbs (a card that replaces the removal of progress, families/nightmare/progress-redirect.ts). */
  readonly before?: Runner;
  /** The verbs of `verbs` that act on the areas themselves, so they run on the whole state, not on the acting seat's view of it (runInstruction in interpret.ts). */
  readonly wholeState?: readonly Instruction["verb"][];
  /** Optional hooks into the core; each is called through rulesFamilies() (src/rules/interpret/family-hooks.ts), in list order unless the hook says otherwise. */
  readonly settle?: SettleHooks;
  readonly travel?: TravelHooks;
  readonly pick?: PickHook;
  readonly pool?: PoolHook;
  readonly condition?: ConditionHook;
  readonly amount?: AmountHook;
  readonly attached?: AttachedHook;
  readonly combat?: CombatHooks;
  readonly play?: PlayHook;
  readonly playReason?: PlayReasonHook;
  readonly revealed?: RevealHook;
  readonly optionalEngage?: OptionalEngageHook;
  readonly deckReset?: DeckResetHook;
  readonly questResult?: QuestResultHook;
  readonly idle?: IdleHook;
  readonly idleCards?: IdleCardsHook;
  readonly triggerBar?: TriggerBarHook;
  readonly round?: RoundHooks;
};
