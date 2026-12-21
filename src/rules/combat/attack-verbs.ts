// Rules: rr.lasting-effects, rr.modifiers (data/rules/entries.json).
import { isStatCondition, type Instruction } from "../../catalog/boundary.ts";

import { frameScope, refCard, resolveAmount } from "../interpret/amounts.ts";
import { characters } from "./combat.ts";
import { hasTrait } from "../interpret/conditions.ts";
import type { EngineStep } from "../core/intents.ts";
import type { ReduceContext } from "../interpret/interpret.ts";
import { pickCandidates } from "../interpret/pick.ts";
import { lastPicked, seatOf } from "../interpret/player-verbs.ts";
import { topFrame } from "../windows/windows.ts";
import { printedOf } from "../core/printed.ts";
import { addModifier } from "../core/keywords.ts";
import { headOf, isolatedAreas } from "../families/breaking/areas.ts";
import { addClassModifier, ALLIES_CLASS, HEROES_CLASS, CHARACTERS_CLASS, DAMAGED_CHARACTERS_CLASS, DAMAGED_STAGING_LOCATIONS_CLASS, ENEMIES_CLASS, PLAYER_ATTACHMENTS_CLASS, QUESTING_CHARACTERS_CLASS, STAGING_LOCATIONS_CLASS, isClassHolder, isTraitedEnemies, isTraitedLocations, isTraitedStaging, STAGING_CLASS, traitedEnemies, traitedLocations, traitedStaging, ownCharacters, engagedEnemies } from "../core/holder-classes.ts";
import type { ScenarioState } from "../core/state.ts";
import { inPlay, livingSeats } from "../core/state.ts";
import type { VerbFocus } from "../interpret/verbs.ts";
import { moveCard } from "../core/zones.ts";
import { declaredDefenders } from "../families/defense/defenders.ts";
import { queueEvent } from "../windows/queue.ts";
import { currentCause, UNATTRIBUTED } from "../core/cause.ts";
import { eorlEngagedSilently } from "../families/eorl/events.ts";
import { widenCondition, widenedTrait } from "../families/alliance/widen.ts";

// Verbs that read or change the enemy attack in progress.
export function runAttackVerb(state: ScenarioState, instruction: Instruction, focus: VerbFocus, steps: EngineStep[], ctx?: ReduceContext): ScenarioState {
  const attack = state.pendingAttack;
  switch (instruction.verb) {
    case "ConsiderUndefended": {
      if (!attack) return state;
      if (instruction.removeDefenders !== true) return { ...state, pendingAttack: { ...attack, undefended: true } };
      // "Remove all defending characters from combat" (00007:A:2): the declared defenders leave the attack and cannot be declared again; nobody defends it.
      const { defenderId: _first, ...rest } = attack;
      const { extra: _extra, ...defense } = attack.defense ?? {};
      const removed = declaredDefenders(attack);
      return { ...state, pendingAttack: { ...rest, undefended: true, removedDefenders: [...(attack.removedDefenders ?? []), ...removed], ...(attack.defense ? { defense } : {}) } };
    }
    case "AfterAttack":
      if (instruction.onDamage) return attack ? { ...state, pendingAttack: { ...attack, onDamage: [...(attack.onDamage ?? []), ...instruction.instructions.map((one) => ({ instruction: one, cause: currentCause(steps, UNATTRIBUTED) }))] } } : state;
      return attack ? { ...state, pendingAttack: { ...attack, after: [...(attack.after ?? []), ...instruction.instructions], afterCause: currentCause(steps, UNATTRIBUTED) } } : state;
    case "EngageNextPlayer": {
      const enemyId = instruction.target === "subject" ? frameScope(state, focus.seat, focus.sourceId).subject : focus.sourceId;
      const enemy = enemyId ? state.cards[enemyId] : undefined;
      if (!enemyId || enemy?.zone !== "engaged" || enemy.controller == null) return state;
      // With no other player there is no next player to engage (faq.next-player).
      const seats = livingSeats(state);
      const at = seats.indexOf(enemy.controller);
      const next = seats[(at + 1) % seats.length];
      // An enemy that holds engagesFirst (Grimrede in stage 2B) is moved all the same: its constant moves it back to the first player at once, a second engagement, before the immediate attack (alep.faq-306194).
      if (next == null || next === enemy.controller) return state;
      steps.push({ kind: "engage", seat: next, enemyId });
      const moved = moveCard(state, enemyId, { zone: "engaged", seat: next });
      if (instruction.announces) return queueEvent(moved, { trigger: "engaged", seat: next, subject: enemyId });
      // The engagement raises no event here, but a Looter enemy still resolves its keyword (alep.looter-x).
      return ctx ? eorlEngagedSilently(moved, enemyId, next, ctx, steps) : moved;
    }
    default:
      return state;
  }
}

// A stat change goes on the source card, on the attacker while an enemy attack is in progress, or on the cards a Pick
// chose or the seat it names. A lasting effect from a player card holds for the cards in play when it resolves
// (rr.lasting-effects), so each card gets its own record.
export function modifyStat(
  state: ScenarioState,
  instruction: Extract<Instruction, { verb: "ModifyStat" }>,
  focus: VerbFocus,
  ctx: ReduceContext,
): ScenarioState {
  const sourceId = focus.sourceId;
  if (!sourceId) return state;
  let targets: string[];
  switch (instruction.target) {
    case "attacker":
      targets = state.pendingAttack ? [state.pendingAttack.enemyId] : [];
      break;
    case "picked":
      targets = [lastPicked(state)];
      break;
    case "pickedPlayerCharacters": {
      const seat = seatOf(lastPicked(state));
      targets = seat == null ? [] : characters(state, seat, ctx.cards);
      break;
    }
    case "ownHeroes":
      targets = [...(state.seats[focus.seat]?.heroes ?? [])];
      break;
    // Every hero the picked player controls (10144).
    case "pickedPlayerHeroes": {
      const seat = seatOf(lastPicked(state));
      targets = seat == null ? [] : [...(state.seats[seat]?.heroes ?? [])];
      break;
    }
    // The character defending the attack in progress (141052:A:2).
    case "defender":
      targets = state.pendingAttack?.defenderId && !state.pendingAttack.undefended ? [state.pendingAttack.defenderId] : [];
      break;
    // The quest card being attempted: it gains Battle or Siege (hon.battle, hon.siege).
    case "currentQuest":
      targets = state.questStage ? [state.questStage] : [];
      break;
    // Every ally, now and entering play later, until the effect ends: an encounter card's lasting effect (rr.lasting-effects,
    // 141071:A:1). The holder is the class, read by modifiedStat.
    case "allies":
      targets = [ALLIES_CLASS];
      break;
    // Every hero, now and entering play later (502004:B:4): the holder is the class, read by heldBy.
    case "everyHero":
      targets = [HEROES_CLASS];
      break;
    // Every character, hero or ally, now and entering play later (19020:A:2): the holder is the class, read by heldBy.
    case "characters":
      targets = [CHARACTERS_CLASS];
      break;
    // Every character the actor controls, now and entering play later (145028:A:2): the holder is the class, read by heldBy.
    case "ownCharacters":
      targets = [ownCharacters(focus.seat)];
      break;
    // Every enemy engaged with the actor, now and engaging later in the phase (903107:A:2, faq.lasting-effects): the holder is the class, read by heldBy.
    case "engagedEnemies":
      targets = [engagedEnemies(focus.seat)];
      break;
    // Every character that is damaged, now and when it is damaged later (143061:A:2): the holder is the class, read by heldBy.
    case "damagedCharacters":
      targets = [DAMAGED_CHARACTERS_CLASS];
      break;
    // Every attachment a player controls, now and entering play later (303093:A:1): the holder is the class, read by heldBy.
    case "playerAttachments":
      targets = [PLAYER_ATTACHMENTS_CLASS];
      break;
    // Every character committed to the quest, now and committing later (04022:A:1): the holder is the class, read by heldBy.
    case "questingCharacters":
      targets = [QUESTING_CHARACTERS_CLASS];
      break;
    // Every enemy in play, staged or engaged, now and entering later (143041:A:2): the holder is the class, read by heldBy.
    case "enemies":
      targets = [instruction.trait != null ? traitedEnemies(widenedTrait(state, sourceId, instruction.trait)) : ENEMIES_CLASS];
      break;
    // Every enemy and location in the staging area, now and arriving later (19167:A:1): the holder is the class, read by heldBy.
    case "stagingCards":
      targets = [instruction.trait != null ? traitedStaging(widenedTrait(state, sourceId, instruction.trait)) : STAGING_CLASS];
      break;
    // Every location in the staging area, now and arriving later (906807:A:1): the holder is the class, read by heldBy.
    case "stagingLocations":
      targets = [STAGING_LOCATIONS_CLASS];
      break;
    // Every location in the staging area that is damaged, now and when damaged later (903506:A:1): the holder is the class, read by heldBy.
    case "damagedStagingLocations":
      targets = [DAMAGED_STAGING_LOCATIONS_CLASS];
      break;
    // Every location in play with the Trait (every one without it, 500033:A:2), in the staging area or active, now and arriving later (900707:A:2): the holder is the class, read by heldBy.
    case "locationsInPlay":
      targets = [traitedLocations(instruction.trait != null ? widenedTrait(state, sourceId, instruction.trait) : "")];
      break;
    // The card the answered event was about ("that ally gets +2 Attack"), the source's host.
    case "subject":
    case "other":
    case "host": {
      const id = refCard(state, instruction.target, frameScope(state, focus.seat, sourceId));
      // A card out of play takes no modifier from a card ability (rr.in-play-and-out-of-play): the dead character an event is about
      // does not carry "cannot ready" into the round when its card is put into play again.
      // A shadow card Helm Hammerhand cancels is face down on him, not in play (304112:B:2).
      targets = id && (inPlay(state.cards[id]?.zone ?? "removed") || (instruction.stat === "shadowCanceled" && state.cards[id]?.zone === "shadow")) ? [id] : [];
      break;
    }
    // A number every living seat holds, one holder each ("reduce each player's threat elimination level by 2", 903303:A:1): the seat holders are read where the number is.
    case "eachSeat":
      targets = livingSeats(state).map((seat) => `seat:${seat}`);
      break;
    // A number a seat holds (the cards it draws in the resource phase): the actor's, or the picked player's.
    case "actorSeat":
      targets = [`seat:${focus.seat}`];
      break;
    case "pickedSeat": {
      const seat = seatOf(lastPicked(state));
      targets = seat == null ? [] : [`seat:${seat}`];
      break;
    }
    // A lasting effect held by the table, every seat (Lost in the Dark's `noQuestProgress`, 41039:A:1): read as the holder "table".
    case "table":
      targets = ["table"];
      break;
    default:
      targets = [sourceId];
  }
  // "Each Dwarf character gets +1 Willpower until the end of the phase": the holders are the cards that match now.
  if (instruction.holders) targets = pickCandidates(state, instruction.holders, focus.seat, [], sourceId, ctx);
  // "+X Attack, where X is the discarded card's cost": X is read from the frame once, and so is any other amount.
  const data = topFrame(state)?.data;
  const scope = frameScope(state, focus.seat, sourceId);
  const base = resolveAmount(state, instruction.amount, scope, ctx);
  const read = instruction.per === "x" ? base * (data?.kind === "effect" ? (data.x ?? 0) : 0) : base;
  const amount = instruction.subtract ? -read : read;
  let next = state;
  const trait = widenedTrait(state, sourceId, instruction.trait);
  // "enemies get +1 Attack for each resource token on them" (506086:A:1): each enemy in play gets the amount times its tokens now.
  if (instruction.eachResource && instruction.target === "enemies") {
    for (const enemy of Object.values(state.cards)) {
      if (!inPlay(enemy.zone) || printedOf(ctx.cards, enemy.code).type !== "enemy" || (trait != null && !hasTrait(next, enemy.id, trait, ctx))) continue;
      if (enemy.resources > 0) next = addModifier(next, enemy.id, sourceId, instruction.stat, amount * enemy.resources, instruction.until);
    }
    return next;
  }
  for (const id of targets) {
    if (trait != null && !id.startsWith("seat:") && !isTraitedEnemies(id) && !isTraitedStaging(id) && !isTraitedLocations(id) && !hasTrait(next, id, trait, ctx)) continue;
    if (id === "table") next = { ...next, modifiers: [...next.modifiers, { instanceId: "table", sourceId, stat: instruction.stat, amount, until: instruction.until }] };
    else if (id.startsWith("seat:")) next = { ...next, modifiers: [...next.modifiers, { instanceId: id, sourceId, stat: instruction.stat, amount, until: instruction.until, ...(trait != null && instruction.stat === "engagedThreatSeat" ? { trait } : {}) }] };
    else next = isClassHolder(id)
      ? addClassModifier(next, id, sourceId, instruction.stat, amount, instruction.until)
      : addModifier(next, id, sourceId, instruction.stat, amount, instruction.until);
  }
  // A condition read each time the stat is read stays on the modifiers it made ("+3 Attack while attacking an enemy with a
  // higher engagement cost than your threat", 04004:A:1).
  // `holderEngaged` names the acting player's seat once the effect resolves.
  const kept = instruction.when?.kind === "holderEngaged" && instruction.when.seat == null ? { ...instruction.when, seat: focus.seat } : instruction.when && widenCondition(state, instruction.when, sourceId);
  // Isolated areas: an encounter card's lasting effect on each enemy reaches the enemies of its own staging area only (mec108.create-staging-area).
  if (isolatedAreas(state) && instruction.target === "enemies" && !kept && next.modifiers.length > state.modifiers.length) {
    const area = { kind: "inArea" as const, seat: headOf(state, focus.seat) };
    return { ...next, modifiers: [...state.modifiers, ...next.modifiers.slice(state.modifiers.length).map((modifier) => ({ ...modifier, when: area }))] };
  }
  if (!isStatCondition(kept) || next.modifiers.length === state.modifiers.length) return next;
  return { ...next, modifiers: [...state.modifiers, ...next.modifiers.slice(state.modifiers.length).map((modifier) => ({ ...modifier, when: kept }))] };
}
