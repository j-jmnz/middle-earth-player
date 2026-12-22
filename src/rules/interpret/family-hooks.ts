// How the core calls the hooks of the mechanic families (docs/architecture.md, Mechanic families): each function walks a family list, rulesFamilies() by
// default (registered by families/index.ts; withFamilies swaps it for a test). A hook returns a new state or the same object, never a changed one.
import type { Amount, Condition, Effect, Instruction, PickSpec } from "../../catalog/boundary.ts";
import type { EngineStep } from "../core/intents.ts";
import type { PrintedCard } from "../core/printed.ts";
import type { ScenarioState } from "../core/state.ts";
import type { AmountScope } from "./amounts.ts";
import type { Scope } from "./conditions.ts";
import type { IdleFrame, IdleMark, PlayHow, QuestTotals, RulesFamily, SettleHook, SettleHooks, TravelCharge } from "./family-manifest.ts";
import type { ReduceContext } from "./interpret.ts";
import type { PickContext } from "./pick.ts";

export type SettlePhase = keyof SettleHooks;

// The family list the core's calls walk: rulesFamilies(), or the one withFamilies sets for a test.
let scoped: readonly RulesFamily[] | null = null;
let registry: { readonly families: () => readonly RulesFamily[]; readonly order: Order } | null = null;
const active = (): readonly RulesFamily[] => scoped ?? loaded().families();
const loaded = () => {
  if (!registry) throw new Error("the mechanic families are not loaded: src/rules/families/index.ts registers them");
  return registry;
};

/**
 * Called once by src/rules/families/index.ts with its lists. The core's hook calls cannot import that file: it imports every family, and the core is
 * imported by them, so a module that reached the core first would read the lists before they exist.
 */
export function registerFamilies(families: () => readonly RulesFamily[], order: Order): void {
  registry = { families, order };
}
const NONE: readonly string[] = [];

/** Runs `fn` with the core's hook calls walking `families` instead of rulesFamilies(), then restores the list (for tests of the core's call sites). */
export function withFamilies<T>(families: readonly RulesFamily[], fn: () => T): T {
  const before = scoped;
  scoped = families;
  try {
    return fn();
  } finally {
    scoped = before;
  }
}

type Order = Readonly<Record<SettlePhase, readonly string[]>>;

// The families that have each kind of hook, once per list: the lists are constants, so the walk is not repeated on every call.
type Hooked = {
  readonly may: readonly RulesFamily[];
  readonly reach: readonly RulesFamily[];
  readonly cost: readonly RulesFamily[];
  readonly forced: readonly RulesFamily[];
  readonly unpayable: readonly RulesFamily[];
  readonly second: readonly RulesFamily[];
  readonly divert: readonly RulesFamily[];
  readonly play: readonly RulesFamily[];
  readonly playReason: readonly RulesFamily[];
  readonly revealed: readonly RulesFamily[];
  readonly pick: readonly RulesFamily[];
  readonly pool: readonly RulesFamily[];
  readonly condition: readonly RulesFamily[];
  readonly amount: readonly RulesFamily[];
  readonly attached: readonly RulesFamily[];
  readonly combat: readonly RulesFamily[];
  readonly optionalEngage: readonly RulesFamily[];
  readonly deckReset: readonly RulesFamily[];
  readonly questResult: readonly RulesFamily[];
  readonly idle: readonly RulesFamily[];
  readonly idleCards: readonly RulesFamily[];
  readonly triggerBar: readonly RulesFamily[];
  readonly round: readonly RulesFamily[];
};
const hookedBy = new WeakMap<readonly RulesFamily[], Hooked>();

function hooked(families: readonly RulesFamily[]): Hooked {
  let found = hookedBy.get(families);
  if (!found) {
    found = {
      may: families.filter((family) => family.travel?.may != null),
      reach: families.filter((family) => family.travel?.reach != null),
      cost: families.filter((family) => family.travel?.cost != null),
      forced: families.filter((family) => family.travel?.forced != null),
      unpayable: families.filter((family) => family.travel?.unpayable != null),
      second: families.filter((family) => family.travel?.second != null),
      divert: families.filter((family) => family.travel?.divert != null),
      play: families.filter((family) => family.play != null),
      playReason: families.filter((family) => family.playReason != null),
      revealed: families.filter((family) => family.revealed != null),
      pick: families.filter((family) => family.pick != null),
      pool: families.filter((family) => family.pool != null),
      condition: families.filter((family) => family.condition != null),
      amount: families.filter((family) => family.amount != null),
      attached: families.filter((family) => family.attached != null),
      combat: families.filter((family) => family.combat != null),
      optionalEngage: families.filter((family) => family.optionalEngage != null),
      deckReset: families.filter((family) => family.deckReset?.hold != null),
      questResult: families.filter((family) => family.questResult != null),
      idle: families.filter((family) => family.idle != null),
      idleCards: families.filter((family) => family.idleCards != null),
      triggerBar: families.filter((family) => family.triggerBar != null),
      round: families.filter((family) => family.round != null),
    };
    hookedBy.set(families, found);
  }
  return found;
}

// The ordered settle hooks, once per family list, order and phase.
const settleCache = new WeakMap<readonly RulesFamily[], WeakMap<Order, Partial<Record<SettlePhase, readonly SettleHook[]>>>>();

/**
 * The settle hooks of the families for the phase, in the order SETTLE_ORDER names them. Every family with a hook for the phase is listed there: explicit
 * order is what keeps play deterministic, so an unlisted one throws at its first use.
 */
export function settleHooks(phase: SettlePhase, families: readonly RulesFamily[] = active(), order: Order = loaded().order): readonly SettleHook[] {
  let byOrder = settleCache.get(families);
  if (!byOrder) {
    byOrder = new WeakMap();
    settleCache.set(families, byOrder);
  }
  let byPhase = byOrder.get(order);
  if (!byPhase) {
    byPhase = {};
    byOrder.set(order, byPhase);
  }
  const cached = byPhase[phase];
  if (cached) return cached;
  const mine = families.filter((family) => family.settle?.[phase] != null);
  for (const family of mine) if (!order[phase].includes(family.name)) throw new Error(`family ${family.name} has a settle.${phase} hook but SETTLE_ORDER.${phase} does not list it`);
  const ordered = order[phase].flatMap((name) => mine.filter((family) => family.name === name)).flatMap((family) => (family.settle?.[phase] ? [family.settle[phase]] : []));
  byPhase[phase] = ordered;
  return ordered;
}

/** Runs the settle hooks of one phase in order, each on the state the one before returned. */
export function runSettle(phase: SettlePhase, state: ScenarioState, ctx: ReduceContext, steps: EngineStep[], families: readonly RulesFamily[] = active(), order: Order = loaded().order): ScenarioState {
  let current = state;
  for (const hook of settleHooks(phase, families, order)) current = hook(current, ctx, steps);
  return current;
}

/** Whether some family lets the players travel from where they are. */
export function familyMayTravel(state: ScenarioState, ctx: ReduceContext, families: readonly RulesFamily[] = active()): boolean {
  for (const family of hooked(families).may) if (family.travel?.may?.(state, ctx) === true) return true;
  return false;
}

/** Whether some family lets the players travel to the location as a second active location. */
export function familyTravelSecond(state: ScenarioState, locationId: string, families: readonly RulesFamily[] = active()): boolean {
  for (const family of hooked(families).second) if (family.travel?.second?.(state, locationId) === true) return true;
  return false;
}

/** The state after a family's interrupt of the travel to the location (904701:A:3), or null when no family interrupts it. */
export function familyTravelDivert(state: ScenarioState, ctx: ReduceContext, locationId: string, steps: EngineStep[], families: readonly RulesFamily[] = active()): ScenarioState | null {
  for (const family of hooked(families).divert) {
    const diverted = family.travel?.divert?.(state, ctx, locationId, steps);
    if (diverted) return diverted;
  }
  return null;
}

/** The locations beyond staging that the families let the players travel to; the same empty list when none adds one. */
export function familyTravelReach(state: ScenarioState, ctx: ReduceContext, families: readonly RulesFamily[] = active()): readonly string[] {
  let found: readonly string[] = NONE;
  for (const family of hooked(families).reach) {
    const more = family.travel?.reach?.(state, ctx);
    if (more && more.length > 0) found = found.length === 0 ? more : [...found, ...more];
  }
  return found;
}

/** The charge a family puts on traveling to the location (`locationId` null: on declining to travel), or null when none does (the first family's charge). */
export function familyTravelCost(state: ScenarioState, ctx: ReduceContext, locationId: string | null, families: readonly RulesFamily[] = active()): TravelCharge | null {
  for (const family of hooked(families).cost) {
    const charge = family.travel?.cost?.(state, ctx, locationId);
    if (charge) return charge;
  }
  return null;
}

/** The staged locations the families say the players must travel to; the same empty list when none does. */
export function familyForcedTravel(state: ScenarioState, ctx: ReduceContext, families: readonly RulesFamily[] = active()): readonly string[] {
  let found: readonly string[] = NONE;
  for (const family of hooked(families).forced) {
    const more = family.travel?.forced?.(state, ctx);
    if (more && more.length > 0) found = found.length === 0 ? more : [...found, ...more];
  }
  return found;
}

/** Whether some family says the players cannot pay this instruction of a Travel line now. */
export function familyTravelUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext, locationId: string, families: readonly RulesFamily[] = active()): boolean {
  for (const family of hooked(families).unpayable) if (family.travel?.unpayable?.(state, instruction, ctx, locationId) === true) return true;
  return false;
}

/** Whether some family holds the encounter discard pile back from an empty deck (families/pelargir/surge-chain.ts): the reset then does not run. */
export function familyHoldsDeckReset(state: ScenarioState, ctx: ReduceContext, families: readonly RulesFamily[] = active()): boolean {
  for (const family of hooked(families).deckReset) if (family.deckReset?.hold?.(state, ctx) === true) return true;
  return false;
}

/** Whether some family bars the card from being played or put into play. */
export function familyPlayBarred(state: ScenarioState, cardId: string, ctx: ReduceContext, families: readonly RulesFamily[] = active(), how: PlayHow = {}): boolean {
  for (const family of hooked(families).play) if (family.play?.(state, cardId, ctx, how) === true) return true;
  return false;
}

/** Why some family bars the card from being played, in its own words (families/wilderland/rounds.ts says which card limits the phase), or null when none does. */
export function familyPlayRefusal(state: ScenarioState, cardId: string, ctx: ReduceContext, families: readonly RulesFamily[] = active()): string | null {
  for (const family of hooked(families).playReason) {
    const reason = family.playReason?.(state, cardId, ctx);
    if (reason != null) return reason;
  }
  return null;
}

/** The question a family asks at the beginning of the round (the stage each player is at, The Siege of Erebor): the state with its frame, or null when no family asks. */
export function familyRoundStart(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[], families: readonly RulesFamily[] = active()): ScenarioState | null {
  for (const family of hooked(families).round) {
    const asked = family.round?.start?.(state, ctx, steps);
    if (asked) return asked;
  }
  return null;
}

/** The seats that make the reveals of the staging step, one for each card in order, as a family says (Eastern Assault: the first player alone); null leaves the core's. */
export function familyRevealSeats(state: ScenarioState, families: readonly RulesFamily[] = active()): readonly number[] | null {
  for (const family of hooked(families).round) {
    const seats = family.round?.reveals?.(state);
    if (seats) return seats;
  }
  return null;
}

/** A card was revealed: each family that notes reveals returns the state it leaves (families/wilderland/rounds.ts notes the first treachery of the round). */
export function familyRevealed(state: ScenarioState, cardId: string, ctx: ReduceContext, families: readonly RulesFamily[] = active()): ScenarioState {
  let next = state;
  for (const family of hooked(families).revealed) next = family.revealed?.(next, cardId, ctx) ?? next;
  return next;
}

/** Whether some family bars the seat from optionally engaging the enemy in the staging area. */
export function familyOptionalEngageBarred(state: ScenarioState, enemyId: string, seat: number, cards: ReadonlyMap<string, PrintedCard>, families: readonly RulesFamily[] = active()): boolean {
  for (const family of hooked(families).optionalEngage) if (family.optionalEngage?.(state, enemyId, seat, cards) === true) return true;
  return false;
}

const wholeStateBy = new WeakMap<readonly RulesFamily[], ReadonlySet<string>>();

/** Whether a family declares the verb works on the whole state, not on one seat's view of it (`RulesFamily.wholeState`). */
export function familyWholeStateVerb(verb: string, families: readonly RulesFamily[] = active()): boolean {
  let verbs = wholeStateBy.get(families);
  if (!verbs) {
    verbs = new Set(families.flatMap((family) => family.wholeState ?? []));
    wholeStateBy.set(families, verbs);
  }
  return verbs.has(verb);
}

/** False when a family's pick predicate rejects the card. */
export function familyPickMatches(state: ScenarioState, id: string, spec: PickSpec, at: PickContext, ctx: ReduceContext, families: readonly RulesFamily[] = active()): boolean {
  for (const family of hooked(families).pick) if (family.pick?.(state, id, spec, at, ctx) === false) return false;
  return true;
}

/** The first family's pool for a pick, or null when no family owns the pick. */
export function familyPool(state: ScenarioState, spec: PickSpec, asking: number, sourceId: string | null, ctx: ReduceContext, families: readonly RulesFamily[] = active()): string[] | null {
  for (const family of hooked(families).pool) {
    const found = family.pool?.(state, spec, asking, sourceId, ctx);
    if (found != null) return found;
  }
  return null;
}

/** The first family's answer to a condition, or null when none owns it. */
export function familyCondition(state: ScenarioState, condition: Condition, scope: Scope, ctx: ReduceContext, families: readonly RulesFamily[] = active()): boolean | null {
  for (const family of hooked(families).condition) {
    const answer = family.condition?.(state, condition, scope, ctx);
    if (answer != null) return answer;
  }
  return null;
}

/** The first family's value for an amount, or null when none owns it. */
export function familyAmount(state: ScenarioState, amount: Exclude<Amount, number>, scope: AmountScope, ctx: ReduceContext, families: readonly RulesFamily[] = active()): number | null {
  for (const family of hooked(families).amount) {
    const value = family.amount?.(state, amount, scope, ctx);
    if (value != null) return value;
  }
  return null;
}

/** Tells the families that AttachSelf attached `id` to `host`, each on the state the one before returned. */
export function familyAttached(state: ScenarioState, id: string, host: string, ctx: ReduceContext, families: readonly RulesFamily[] = active()): ScenarioState {
  let current = state;
  for (const family of hooked(families).attached) current = family.attached?.(current, id, host, ctx) ?? current;
  return current;
}

/** Why a family bars the character from defending the attack in progress, or null (the first family's reason). */
export function familyDefenseReason(state: ScenarioState, defender: PrintedCard, cards: ReadonlyMap<string, PrintedCard>, defenderId: string, families: readonly RulesFamily[] = active()): string | null {
  for (const family of hooked(families).combat) {
    const reason = family.combat?.defense?.(state, defender, cards, defenderId);
    if (reason) return reason;
  }
  return null;
}

/** The state the families leave once the damage of the enemy attack in progress is dealt: each family's `combat.damaged` reads what changed between `before` and `after` (Venom, `poison`). */
export function familyAttackDamaged(before: ScenarioState, after: ScenarioState, ctx: ReduceContext, steps: EngineStep[], families: readonly RulesFamily[] = active()): ScenarioState {
  let next = after;
  for (const family of hooked(families).combat) next = family.combat?.damaged?.(before, next, ctx, steps) ?? next;
  return next;
}

/** Why a family bars the attacker from being declared against the enemy, or null (the first family's reason). */
export function familyAttackReason(state: ScenarioState, enemyId: string, attacker: PrintedCard, target: PrintedCard, attackerId: string, cards: ReadonlyMap<string, PrintedCard>, families: readonly RulesFamily[] = active()): string | null {
  for (const family of hooked(families).combat) {
    const reason = family.combat?.attack?.(state, enemyId, attacker, target, attackerId, cards);
    if (reason) return reason;
  }
  return null;
}

/** The characters a family sends an undefended attack's damage to instead of the heroes (the first non-empty answer), or an empty list. */
export function familyUndefendedTargets(state: ScenarioState, candidates: () => readonly string[], cards: ReadonlyMap<string, PrintedCard>, families: readonly RulesFamily[] = active()): readonly string[] {
  for (const family of hooked(families).combat) {
    const found = family.combat?.undefended?.(state, candidates, cards);
    if (found && found.length > 0) return found;
  }
  return NONE;
}

/** The state a family leaves when it replaces the combat damage an enemy attack is about to deal, or null when none does (the first family's answer). */
export function familyCombatInstead(state: ScenarioState, enemyId: string, assigned: string, raw: number, ctx: ReduceContext, steps: EngineStep[], families: readonly RulesFamily[] = active()): ScenarioState | null {
  for (const family of hooked(families).combat) {
    const next = family.combat?.instead?.(state, enemyId, assigned, raw, ctx, steps);
    if (next) return next;
  }
  return null;
}

/** The state a family leaves when it places the progress or the threat of a resolved quest itself (the Defense keyword), or null when none does and the core resolves it (the first family's answer). */
export function familyQuestResult(state: ScenarioState, totals: QuestTotals, cards: ReadonlyMap<string, PrintedCard>, steps: EngineStep[], canAdvance: (state: ScenarioState) => boolean, families: readonly RulesFamily[] = active()): ScenarioState | null {
  for (const family of hooked(families).questResult) {
    const next = family.questResult?.(state, totals, cards, steps, canAdvance);
    if (next) return next;
  }
  return null;
}

/** Whether the family that owns the instruction's verb says it would change nothing (see IdleHook); null when no family owns the verb. */
export function familyIdle(state: ScenarioState, instruction: Instruction, sourceId: string, frame: IdleFrame, ctx: ReduceContext, mark: IdleMark, families: readonly RulesFamily[] = active()): boolean | null {
  for (const family of hooked(families).idle) {
    const answer = family.idle?.(state, instruction, sourceId, frame, ctx, mark);
    if (answer != null) return answer;
  }
  return null;
}

/** The cards the family that owns the instruction's verb says it makes for the steps after it (see IdleCardsHook), or null when no family owns the verb. */
export function familyIdleCards(state: ScenarioState, instruction: Instruction, sourceId: string, frame: IdleFrame, ctx: ReduceContext, families: readonly RulesFamily[] = active()): readonly string[] | null {
  for (const family of hooked(families).idleCards) {
    const cards = family.idleCards?.(state, instruction, sourceId, frame, ctx);
    if (cards != null) return cards;
  }
  return null;
}

/** Why a family bars the seat from using this Action or Response, or null when none does (families/player-objectives/opt-in.ts). */
export function familyTriggerBar(state: ScenarioState, effect: Effect, sourceId: string, seat: number, ctx: ReduceContext, families: readonly RulesFamily[] = active()): string | null {
  for (const family of hooked(families).triggerBar) {
    const reason = family.triggerBar?.(state, effect, sourceId, seat, ctx);
    if (reason != null) return reason;
  }
  return null;
}
