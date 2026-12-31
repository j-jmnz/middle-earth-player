import { triggerIntents, triggerReason } from "../player/actions.ts";
import { attackDeclared, canAttack, canDefend, characters, declarableEnemies, defenderIds, hasLegalAttack, undefendedTargets } from "../combat/combat.ts";
import { archeryRecipients, archeryShares } from "../combat/archery.ts";
import { assignableDamage } from "../core/damage.ts";
import { optionIntents, optionReason } from "../windows/choices.ts";
import { mulliganTriggers } from "../families/deck/play.ts";
import { hideCommitReason, hideCommitters } from "../quest/hide.ts";
import { fortitudeCommitReason, fortitudeCommitters } from "../families/mount-doom/commit.ts";
import { escapeCommitReason, escapeCommitters } from "../families/escape/commit.ts";
import type { LegalIntent, PlayerIntent, Selection } from "../core/intents.ts";
import { suppliesNumber } from "../core/intents.ts";
import type { ReduceContext } from "../interpret/interpret.ts";
import { hasKeyword } from "../core/keywords.ts";
import { attachmentTargets, discardPlayable, playReason, playWindowReason } from "../player/planning.ts";
import { resolutionIntents, resolutionReason } from "../setup/resolution.ts";
import { optionalEnemies, stagingLocations } from "../quest/quest.ts";
import { defenseBlocked, forcedTravel, travelBlocked, travelCostUnpayable, travelProgressReason, seatBarred } from "../interpret/restrictions.ts";
import { flagged, modifierActive, perilLock, type ScenarioState } from "../core/state.ts";
import { attackRuleReason } from "../families/attack/targets.ts";
import { mustDeclareReason } from "../families/armies/defender.ts";
import { familyAttackReason, familyDefenseReason, familyMayTravel, familyTravelReach, familyTravelSecond } from "../interpret/family-hooks.ts";
import { travelsOverActive } from "../families/grapple/travel.ts";
import { exploring } from "../families/island/map.ts";
import { islandMayTravel, islandReach } from "../families/island/travel.ts";
import { freeSlot, mustTravel } from "../families/south/locations.ts";
import { focusReason } from "../families/nightmare/heirs.ts";
import { viewOf } from "../families/breaking/areas.ts";
import { commitLimitReason } from "../families/play/commit-limit.ts";
import { commitClosed } from "../quest/commit-once.ts";
import { commitBarredByEmptyHand } from "../families/ring-maker/player-bars.ts";
import { askingToCommit, sailingBlocks, sailingCommitReason, sailingCommitters, sailingIntents } from "../families/sea/sailing-legal.ts";
import { flaggedByClass } from "../core/holder-classes.ts";
import { hasTrait } from "../interpret/conditions.ts";
import { printedOf } from "../core/printed.ts";
import { asksNoOne } from "./sender.ts";
import { engagesInPlace } from "../core/engaged.ts";

const NUMBER = "The engine computes that number";

export function legalIntents(state: ScenarioState, ctx: ReduceContext): LegalIntent[] {
  if (asksNoOne(state)) return [];
  if (state.seats[state.activeSeat]?.eliminated) return [];
  const window = state.window;
  if (!window) return [];
  switch (window.kind) {
    case "mulligan":
      // A Response used in place of the mulligan (Galdor of the Havens, families/deck/play.ts) is offered beside them.
      return state.mulliganSeats.includes(state.activeSeat)
        ? [{ type: "Keep" }]
        : [{ type: "Keep" }, { type: "Mulligan" }, ...mulliganTriggers(state, ctx)];
    case "pass":
      // While the first player commits characters to a Sailing test, only that and passing are open (families/sea/sailing.ts).
      return sailingIntents(state) ?? passIntents(state, ctx);
    case "frameAction":
      return passIntents(state, ctx);
    case "hideCommit":
      return [{ type: "CommitHide" }];
    case "fortitudeCommit":
      return [{ type: "CommitFortitude" }];
    case "escapeCommit":
      return [{ type: "CommitEscape" }];
    case "choose":
      return optionIntents(state);
    case "cancelOffer":
      return triggerIntents(state, ctx);
    case "response":
      return [{ type: "Pass" }, ...triggerIntents(state, ctx)];
    case "look":
      return [{ type: "Pass" }];
    case "resolution":
      return resolutionIntents(state, ctx);
    case "travel":
      return travelIntents(state, ctx);
    case "optionalEngage":
      return optionalEnemies(state, ctx.cards).length > 0 ? [{ type: "Engage" }, { type: "DeclineEngage" }] : [{ type: "DeclineEngage" }];
    case "chooseEnemy":
      return [{ type: "ChooseEnemy" }];
    case "defense":
      return state.pendingAttack?.undefended ? [{ type: "Undefended" }] : mustDefend(state, ctx) ? [{ type: "DeclareDefender" }] : [{ type: "DeclareDefender" }, { type: "Undefended" }];
    case "archery":
      return [{ type: "Distribute", total: archeryShares(state, ctx.cards, window.total, window.seat).due }];
    case "playerAttack":
      return hasLegalAttack(state, state.activeSeat, ctx.cards)
        ? [{ type: "DeclareAttackers" }, { type: "DeclineAttack" }]
        : [{ type: "DeclineAttack" }];
  }
}

export function legalTargets(state: ScenarioState, selection: Selection, ctx: ReduceContext): readonly string[] {
  switch (selection.type) {
    case "PlayCard":
      return attachmentTargets(state, selection.cardId, ctx);
    case "Commit":
      return askingToCommit(state) ? sailingCommitters(state, ctx) : committers(state, state.activeSeat, ctx);
    case "CommitHide":
      return state.window?.kind === "hideCommit" ? hideCommitters(state, state.window.seat, ctx.cards) : [];
    case "CommitFortitude":
      return state.window?.kind === "fortitudeCommit" ? fortitudeCommitters(state, state.window.seat) : [];
    case "CommitEscape":
      return state.window?.kind === "escapeCommit" ? escapeCommitters(state, state.window.seat, ctx) : [];
    case "Travel":
      return canTravel(state, ctx) ? travelTargets(state, ctx) : [];
    case "Engage":
      return optionalEnemies(state, ctx.cards);
    case "ChooseEnemy":
      return state.window?.kind === "chooseEnemy" ? state.window.options : [];
    case "DeclareDefender": {
      if (state.pendingAttack?.undefended) return [];
      return declarableDefenders(state, ctx);
    }
    case "Undefended":
      return undefendedTargets(state, state.pendingAttack?.seat ?? state.activeSeat, ctx.cards);
    case "DeclareAttackers":
      return declarableEnemies(state, state.activeSeat, selection.cardId, ctx.cards);
    case "Distribute":
      return archeryRecipients(state, ctx.cards, state.window?.kind === "archery" ? state.window.seat : undefined);
  }
}

export function rejectionReason(state: ScenarioState, intent: PlayerIntent, ctx: ReduceContext): string | null {
  if (suppliesNumber(intent)) return NUMBER;
  if (state.lost) return "The game is lost";
  // Resigning is open to the table at any moment, a Peril lock or an eliminated active seat included.
  if (intent.type === "Resign") return null;
  if (state.seats[state.activeSeat]?.eliminated) return "That seat is eliminated";
  const locked = perilLock(state);
  if (locked != null && state.activeSeat !== locked && !mandatory(state)) {
    return "Peril: other seats cannot act";
  }
  // No Action is used during a Sailing test (dcce.sailing-tests).
  const blocked = sailingBlocks(state, intent.type);
  if (blocked) return blocked;
  switch (intent.type) {
    case "Keep":
      return state.window?.kind === "mulligan" ? null : "Mulligan is closed";
    case "Mulligan":
      if (state.window?.kind !== "mulligan") return "Mulligan is closed";
      return state.mulliganSeats.includes(state.activeSeat) ? "A second mulligan is not allowed" : null;
    case "Pass":
      return (
        mustCommitReason(state, ctx) ??
        (state.window?.kind === "pass" ||
        state.window?.kind === "frameAction" ||
        state.window?.kind === "cancelOffer" ||
        state.window?.kind === "look" ||
        state.window?.kind === "response"
          ? null
          : "That intent is not legal in this window")
      );
    case "PlayCard":
      return playReason(state, intent, ctx);
    case "Commit":
      return askingToCommit(state) ? sailingCommitReason(state, intent.cardIds, ctx) : commitReason(state, intent, ctx);
    case "CommitHide":
      return hideCommitReason(state, intent, ctx);
    case "CommitFortitude":
      return fortitudeCommitReason(state, intent);
    case "CommitEscape":
      return escapeCommitReason(state, intent, ctx);
    case "Trigger":
      return triggerReason(state, intent, ctx);
    case "Choose":
      return optionReason(state, intent);
    case "ChooseResolution":
      return resolutionReason(state, intent, ctx);
    case "Travel":
      return travelReason(state, intent, ctx);
    case "DeclineTravel":
      if (state.window?.kind !== "travel") return "That intent is not legal in this window";
      return mustTravelNow(state, ctx) && canTravel(state, ctx) && travelTargets(state, ctx).length > 0 ? "The players must travel to a location, if able" : null;
    case "Engage":
      return engageReason(state, intent, ctx);
    case "DeclineEngage":
      return state.window?.kind === "optionalEngage" ? null : "That intent is not legal in this window";
    case "ChooseEnemy":
      return choiceReason(state, intent);
    case "DeclareDefender":
      return defenderReason(state, intent, ctx);
    case "Undefended":
      return undefendedReason(state, intent, ctx);
    case "DeclareAttackers":
      return attackReason(state, intent, ctx);
    case "DeclineAttack":
      return state.window?.kind === "playerAttack" ? null : "That intent is not legal in this window";
    case "Distribute":
      return distributeReason(state, intent, ctx);
    default:
      return "That intent is not legal in this window";
  }
}

// A decision the rules force on a seat is not an action Peril can take away.
function mandatory(state: ScenarioState): boolean {
  const kind = state.window?.kind;
  return kind === "choose" || kind === "cancelOffer" || kind === "defense";
}

// The heroes that must commit to the quest and have not, while the seat is still able to: "attached hero must commit to the quest, if able" (101163:A:1, the flag `mustCommit`).
function mustCommitLeft(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  if (state.mode !== "questCommit" || state.window?.kind !== "pass" || state.modifiers.length === 0 || askingToCommit(state) || commitClosed(state, seat)) return [];
  return committers(state, seat, ctx).filter((id) => flagged(state, id, "mustCommit"));
}

// Those of them the table's limit on a commit lets the seat commit on their own: a Pass waits for no other, or neither it nor a Commit would be legal.
function mustCommitNow(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  return mustCommitLeft(state, seat, ctx).filter((id) => commitLimitReason(state, seat, [id], ctx.cards) === null);
}

// The refusal of a Pass while a hero still owes its commitment, naming the hero and the card that says so ("Aragorn must commit to the quest (A Fell Dread)").
function mustCommitReason(state: ScenarioState, ctx: ReduceContext): string | null {
  const owed = mustCommitNow(state, state.activeSeat, ctx);
  return owed.length === 0 ? null : owedReason(state, owed, ctx);
}

function owedReason(state: ScenarioState, owed: readonly string[], ctx: ReduceContext): string {
  const heroes = owed.map((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").name);
  const sources = new Set(state.modifiers.filter((modifier) => modifier.stat === "mustCommit" && owed.includes(modifier.instanceId ?? "") && modifierActive(state, modifier)).map((modifier) => printedOf(ctx.cards, state.cards[modifier.sourceId]?.code ?? "").name));
  return `${heroes.join(" and ")} must commit to the quest${sources.size > 0 ? ` (${[...sources].join(", ")})` : ""}`;
}

function passIntents(state: ScenarioState, ctx: ReduceContext): LegalIntent[] {
  const intents: LegalIntent[] = mustCommitNow(state, state.activeSeat, ctx).length > 0 ? [] : [{ type: "Pass" }];
  // Events are Actions and may be played in any action window; allies and attachments in the planning phase.
  // The top card of the deck too, when a hero lets the seat play it (Gandalf).
  const top = state.seats[state.activeSeat]?.deck[0];
  for (const cardId of [...(state.seats[state.activeSeat]?.hand ?? []), ...(top ? [top] : []), ...discardPlayable(state, state.activeSeat, ctx)]) {
    if (playWindowReason(state, cardId, ctx) === null) intents.push({ type: "PlayCard", cardId });
  }
  // The quest commitment is open in the pass window only, not in an action window between steps (a Sailing window before it, say).
  if (state.mode === "questCommit" && state.window?.kind === "pass" && !commitClosed(state, state.activeSeat)) intents.push({ type: "Commit" });
  intents.push(...triggerIntents(state, ctx));
  return intents;
}

// A slot is free for the traveling seat: its own active location once stages are separate (families/breaking/areas.ts).
// Under Exploration the active location stays, and the players may travel from it once it holds progress equal to its quest points (families/island/travel.ts).
function hasTravelSlot(state: ScenarioState, ctx: ReduceContext): boolean {
  return freeSlot(viewOf(state, state.activeSeat)) != null || travelsOverActive(state) || islandMayTravel(state, ctx.cards) || familyMayTravel(state, ctx);
}

// Besides a slot, a location a family lets the players travel to as a second active location (Fisherman's Dock, 50223:A:2) opens travel.
function canTravel(state: ScenarioState, ctx: ReduceContext): boolean {
  return hasTravelSlot(state, ctx) || stagingLocations(state, ctx.cards).some((id) => familyTravelSecond(state, id));
}

// The locations the players may travel to: those in the staging area, and the ones the active location lets them reach beyond it (Winding Caverns, 12073:A:2), then any a family's travel hook adds (interpret/family-hooks.ts).
function travelCandidates(state: ScenarioState, ctx: ReduceContext): string[] {
  const staged = stagingLocations(state, ctx.cards, state.separate ? state.activeSeat : undefined);
  const reach = familyTravelReach(state, ctx);
  const beyond = islandMayTravel(state, ctx.cards) ? [...staged, ...islandReach(state)] : staged;
  return reach.length > 0 ? [...beyond, ...reach] : beyond;
}

function travelTargets(state: ScenarioState, ctx: ReduceContext): string[] {
  // Once stages are separate the seat that travels chooses among the locations of its own staging area.
  const candidates = travelCandidates(state, ctx);
  // With no slot free and no stage that lets the players travel anyway, only a location a family lets them travel to as a second active location (Fisherman's Dock, 50223:A:2).
  const slotless = !hasTravelSlot(state, ctx);
  const open = (slotless ? candidates.filter((id) => familyTravelSecond(state, id)) : candidates).filter((id) => !travelBlocked(state, ctx, id) && !travelCostUnpayable(state, ctx, id));
  // A location that says the players must travel to it (01088:A:1) is the only one they may travel to.
  const forced = forcedTravel(state, ctx);
  return forced.length > 0 ? open.filter((id) => forced.includes(id)) : open;
}

// The players may not decline to travel: a card says they must (mec109.stage-4) or a location says they must travel to it (01088:A:1).
function mustTravelNow(state: ScenarioState, ctx: ReduceContext): boolean {
  return mustTravel(state) || forcedTravel(state, ctx).length > 0;
}

function travelIntents(state: ScenarioState, ctx: ReduceContext): LegalIntent[] {
  const intents: LegalIntent[] = [{ type: "DeclineTravel" }];
  if (canTravel(state, ctx) && travelTargets(state, ctx).length > 0) {
    // "The players must travel to a location, if able" (mec109.stage-4): no declining while they can.
    return mustTravelNow(state, ctx) ? [{ type: "Travel" }] : [{ type: "Travel" }, ...intents];
  }
  return intents;
}

function committers(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  if (commitClosed(state, seat)) return [];
  // "Do not commit characters to the quest" (143078:B:1).
  if (state.modifiers.length > 0 && flagged(state, "table", "cannotCommit")) return [];
  // "Any player who does not control a hero with at least 1 Clue objective attached cannot commit characters to this quest" (02013:B:1).
  if (seatBarred(state, ctx, seat, "commit") || commitBarredByEmptyHand(state, seat)) return [];
  return characters(state, seat, ctx.cards).filter((id) => {
    const instance = state.cards[id];
    // "Can commit to quests while exhausted" (11009:A:1).
    return instance != null && (!instance.exhausted || flagged(state, id, "commitsExhausted")) && !instance.committed && !flaggedByClass(state, instance, printedOf(ctx.cards, instance.code), "cannotQuest", (trait) => hasTrait(state, id, trait, ctx)) && (!flagged(state, id, "cannotExhaust") || flagged(state, id, "noExhaustQuest"));
  });
}

function commitReason(
  state: ScenarioState,
  intent: Extract<PlayerIntent, { type: "Commit" }>,
  ctx: ReduceContext,
): string | null {
  if (state.window?.kind !== "pass" || state.mode !== "questCommit") return "That intent is not legal in this window";
  if (commitClosed(state, state.activeSeat)) return "A player commits all their characters to the quest at once";
  if (intent.cardIds.length === 0) return "Commit at least one character";
  const legal = new Set(committers(state, state.activeSeat, ctx));
  for (const id of intent.cardIds) {
    if (!legal.has(id)) return "That character cannot commit";
  }
  return commitLimitReason(state, state.activeSeat, intent.cardIds, ctx.cards) ?? leftOutReason(state, intent.cardIds, ctx);
}

/**
 * The characters that must commit to the quest, if able, and are not among `cardIds`: the seat has no second commit to add them in. One is able while the table's limit on a commit has room for it beside the
 * cards named, or in the place of one of them that is free to stay.
 */
export function mustCommitMissing(state: ScenarioState, cardIds: readonly string[], ctx: ReduceContext): string[] {
  const owed = mustCommitLeft(state, state.activeSeat, ctx);
  const fits = (ids: readonly string[]) => commitLimitReason(state, state.activeSeat, ids, ctx.cards) === null;
  return owed.filter((id) => !cardIds.includes(id) && (fits([...cardIds, id]) || cardIds.some((free) => !owed.includes(free) && fits([...cardIds.filter((one) => one !== free), id]))));
}

function leftOutReason(state: ScenarioState, cardIds: readonly string[], ctx: ReduceContext): string | null {
  const missing = mustCommitMissing(state, cardIds, ctx);
  return missing.length > 0 ? owedReason(state, missing, ctx) : null;
}

function travelReason(
  state: ScenarioState,
  intent: Extract<PlayerIntent, { type: "Travel" }>,
  ctx: ReduceContext,
): string | null {
  if (state.window?.kind !== "travel") return "That intent is not legal in this window";
  if (!canTravel(state, ctx)) return exploring(state) ? "The active location needs progress equal to its quest points before the players can travel from it" : "An active location is already in play";
  if (!travelCandidates(state, ctx).includes(intent.locationId)) return "That location is not in staging";
  const forced = forcedTravel(state, ctx);
  if (forced.length > 0 && !forced.includes(intent.locationId)) return "The players must travel to the location that says so";
  if (travelBlocked(state, ctx, intent.locationId)) return travelProgressReason(state, ctx, intent.locationId) ?? "Players cannot travel to that location now";
  if (travelCostUnpayable(state, ctx, intent.locationId)) return "The players cannot pay that location's Travel cost";
  return null;
}

function engageReason(
  state: ScenarioState,
  intent: Extract<PlayerIntent, { type: "Engage" }>,
  ctx: ReduceContext,
): string | null {
  if (state.window?.kind !== "optionalEngage") return "That intent is not legal in this window";
  if (!optionalEnemies(state, ctx.cards).includes(intent.enemyId)) return "That enemy cannot be optionally engaged";
  return null;
}

function choiceReason(state: ScenarioState, intent: Extract<PlayerIntent, { type: "ChooseEnemy" }>): string | null {
  if (state.window?.kind !== "chooseEnemy") return "That intent is not legal in this window";
  if (!state.window.options.includes(intent.enemyId)) return "That enemy is not a legal choice";
  return null;
}

function defenderReason(
  state: ScenarioState,
  intent: Extract<PlayerIntent, { type: "DeclareDefender" }>,
  ctx: ReduceContext,
): string | null {
  if (state.window?.kind !== "defense" || !state.pendingAttack) return "That intent is not legal in this window";
  if (state.pendingAttack.undefended) return "This attack is considered undefended";
  const defender = state.cards[intent.defenderId];
  if (!defender) return "That character cannot defend";
  if (defender.controller !== state.pendingAttack.seat) {
    if (!hasKeyword(state, defender.id, "sentinel", ctx.cards)) return "Sentinel is required to defend for another seat";
  }
  // A ship-enemy's attack is defended only by a ship-objective (dcce.ship-enemies, dcce.ship-objectives).
  const ship = familyDefenseReason(state, printedOf(ctx.cards, defender.code), ctx.cards, defender.id);
  if (ship) return ship;
  if (!canDefend(state, state.pendingAttack.seat, intent.defenderId, ctx.cards)) return "That character cannot defend";
  if (defenseBlocked(state, ctx, intent.defenderId)) return "That character cannot defend this enemy's attack";
  return null;
}

// The characters DeclareDefender may name now: the one list the offer, the targets and mustDefend all read.
function declarableDefenders(state: ScenarioState, ctx: ReduceContext): string[] {
  const seat = state.pendingAttack?.seat ?? state.activeSeat;
  return defenderIds(state, seat, ctx.cards).filter((id) => !defenseBlocked(state, ctx, id));
}

// The attack must be defended while a character can defend it (Ravenous Warg, 132059:A:1). An attack already considered undefended (its defender left play, rr.step-6-4-3) has no defender to force. The offer and the refusal both read this.
function mustDefend(state: ScenarioState, ctx: ReduceContext): boolean {
  const attack = state.pendingAttack;
  return attack?.mustDefend != null && attack.undefended !== true && declarableDefenders(state, ctx).length > 0;
}

function undefendedReason(state: ScenarioState, intent: Extract<PlayerIntent, { type: "Undefended" }>, ctx: ReduceContext): string | null {
  if (state.window?.kind !== "defense" || !state.pendingAttack) return "That intent is not legal in this window";
  if (mustDefend(state, ctx)) return mustDeclareReason(state.pendingAttack.mustDefend ?? true);
  const heroes = undefendedTargets(state, state.pendingAttack.seat, ctx.cards);
  // A seat whose only heroes are held by an enemy (Carried Away, 18074) has no hero to take the attack: it is undefended and deals no damage (shadow.ts, resolveAttack).
  if (heroes.length === 0) return null;
  if (heroes.length === 1) {
    const only = heroes[0];
    if (intent.heroId != null && intent.heroId !== only) return "Choose a hero";
    return null;
  }
  // Left undefended with no hero named (rr.step-6-4-1): the damage is assigned at the damage step, after the shadow effect (rr.step-6-4-3).
  if (intent.heroId == null) return state.pendingAttack.shadowResolved ? "Choose a hero" : null;
  return heroes.includes(intent.heroId) ? null : "Choose a hero";
}

function attackReason(
  state: ScenarioState,
  intent: Extract<PlayerIntent, { type: "DeclareAttackers" }>,
  ctx: ReduceContext,
): string | null {
  if (state.window?.kind !== "playerAttack") return "That intent is not legal in this window";
  if (intent.attackerIds.length === 0) return "Declare at least one attacker";
  const enemy = state.cards[intent.enemyId];
  if (!enemy || (enemy.zone !== "engaged" && !engagesInPlace(state, enemy.id))) return "That enemy cannot be attacked";
  // A card's attack window, an attack into the staging area (families/attack/targets.ts).
  const ruled = attackRuleReason(state, intent);
  if (ruled) return ruled;
  if (attackDeclared(state, state.activeSeat, intent.enemyId)) return "That enemy was already attacked this phase";
  const seen = new Set<string>();
  for (const attackerId of intent.attackerIds) {
    if (seen.has(attackerId)) return "That character cannot attack twice";
    seen.add(attackerId);
    if (!canAttack(state, state.activeSeat, attackerId, intent.enemyId, ctx.cards)) {
      const barred = familyAttackReason(state, intent.enemyId, printedOf(ctx.cards, state.cards[attackerId]?.code ?? ""), printedOf(ctx.cards, enemy.code), attackerId, ctx.cards);
      if (barred) return barred;
      if (enemy.controller !== state.activeSeat) return "Ranged is required to attack an enemy engaged with another seat";
      return "That attack is illegal";
    }
  }
  return null;
}

function distributeReason(
  state: ScenarioState,
  intent: Extract<PlayerIntent, { type: "Distribute" }>,
  ctx: ReduceContext,
): string | null {
  if (state.window?.kind !== "archery") return "That intent is not legal in this window";
  const legal = new Set(archeryRecipients(state, ctx.cards, state.window.seat));
  const seen = new Set<string>();
  let sum = 0;
  for (const assignment of intent.assignments) {
    if (!Number.isInteger(assignment.amount) || assignment.amount < 0) return "That assignment is not a share of the total";
    if (seen.has(assignment.cardId) || !legal.has(assignment.cardId)) return "That character cannot take archery damage";
    if (assignment.amount > assignableDamage(state, assignment.cardId, ctx.cards)) return "A character cannot be assigned more archery damage than it has hit points left";
    seen.add(assignment.cardId);
    sum += assignment.amount;
  }
  if (sum !== archeryShares(state, ctx.cards, state.window.total, state.window.seat).due) return "Those amounts must sum to the total";
  // Ithilien Overlook (902005:A:2): the damage stays on one character until it is destroyed.
  return focusReason(state, intent.assignments, ctx.cards);
}
