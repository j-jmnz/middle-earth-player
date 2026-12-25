// Effect items that act on a picked or found card: ReturnToStaging, AttachSelf, the searches, ShuffleIntoDeck, DiscardRestricted, ReadyHero,
// BarAttack, PlaceProgressOnLocation. The candidates are found, one is chosen (copies out of play are one choice, distinctChoices), and the verb applies.
import { eventCharacterHost } from "../families/wilderland/attach-event.ts";
import { announceLooked } from "../families/encounter/looked.ts";
import type { Instruction } from "../../catalog/boundary.ts";
import { characters } from "../combat/combat.ts";
import { frameScope, hostOf, refCard } from "./amounts.ts";
import { immuneTo } from "./immune-targets.ts";
import { askTarget } from "../windows/choices.ts";
import { hasTrait } from "./conditions.ts";
import { greatestChallenge, outOfPlayChoices, searchable } from "./search.ts";
import { applyTargetVerb, markShort, protectableSeats, targetCandidates } from "./effect-verbs.ts";
import { seatOf } from "./player-verbs.ts";
import { startReveal } from "../windows/frames.ts";
import { currentCause, UNATTRIBUTED } from "../core/cause.ts";
import type { EngineStep } from "../core/intents.ts";
import type { ReduceContext } from "./interpret.ts";
import { moveEncounter } from "../families/encounter/moves.ts";
import { activeOf, stagingDest } from "../families/breaking/areas.ts";
import { attachHeroHosts, attachHostChooser } from "../families/play/hooks.ts";
import { lastPickedSeat } from "../families/play/refs.ts";
import { familyAttached } from "./family-hooks.ts";
import { controlledShips, defendingShip } from "../families/sea/campaign.ts";
import { discardDestination } from "../core/destroy.ts";
import { sendAway } from "../families/objectives/claimed.ts";
import { printedOf } from "../core/printed.ts";
import { hasKeyword, modifiedStat } from "../core/keywords.ts";
import { attachBlocked, restrictedAttachments } from "./restrictions.ts";
import type { Frame, QueueItem, ScenarioState } from "../core/state.ts";
import { distinctChoices, flagged, livingSeats, updateCard } from "../core/state.ts";
import { shuffleIds } from "../core/seed.ts";
import { seatFor, shuffleEncounterDeck, shuffleIntoEncounterDeck } from "./verbs.ts";
import { patchTop, topFrame } from "../windows/windows.ts";
import { queueEvent } from "../windows/queue.ts";
import { gameReads } from "../core/game-reads.ts";
import { listens } from "../families/encounter/reveal.ts";
import { scourEffects } from "../families/ring-maker/scour.ts";
import { attachTo, inPlay, moveCard, turnedUp } from "../core/zones.ts";
import { eorlPutEngaged } from "../families/eorl/events.ts";
import { notMounts } from "../families/eorl/mount-held.ts";

function hasEnemyType(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  const instance = state.cards[id];
  return instance != null && printedOf(ctx.cards, instance.code).type === "enemy";
}

function candidates(state: ScenarioState, item: QueueItem, sourceId: string | null, ctx: ReduceContext): string[] {
  const instruction = item.instruction;
  switch (instruction.verb) {
    case "ReturnToStaging": {
      const target = instruction.target;
      // An ability only acts on a card in play (rr.in-play-and-out-of-play): a card that left play, shuffled into the encounter deck (143049:A:2) or discarded (51049:A:1), is not returned to the staging
      // area by an AfterAttack that is still to run. A card a Shadow effect adds to the staging area lies in the shadow zone (Thunderstruck, 11177:A:5), and a Scour card resolves from the discard pile
      // (rm.scour, 08131:A:2): their text names the area.
      const selfZone = sourceId ? state.cards[sourceId]?.zone : undefined;
      // A card in the victory display that hears a Forced effect from there (`fromVictory`, 903403:A:2: "While ~ is in the victory display, it gains: ...return ~ to the staging area") comes back from it.
      const fromVictory = selfZone === "victory" && sourceId != null && ctx.effects.some((effect) => effect.fromVictory === true && effect.cardCode === state.cards[sourceId]?.code);
      if (target.kind === "self") return sourceId && selfZone != null && (inPlay(selfZone) || selfZone === "shadow" || fromVictory || (selfZone === "encounterDiscard" && scourEffects(state, sourceId, ctx).length > 0)) ? [sourceId] : [];
      if (target.kind === "host") return [hostOf(state, sourceId)].filter((id): id is string => id != null);
      if (target.kind === "activeLocation") {
        // The acting seat's own active location once stages are separate.
        const active = activeOf(state, item.seat);
        // An active location immune to card effects stays where it is (East-gate, 03016:A:1; dwd.immune-to-card-effects).
        return active && active !== sourceId && !immuneTo(state, active, sourceId, ctx) ? [active] : [];
      }
      // An enemy immune to the effect stays where it is (rr.immune).
      if (target.kind === "picked" || target.kind === "previous" || target.kind === "subject" || target.kind === "attacker" || target.kind === "other") {
        const id = refCard(state, target.kind, frameScope(state, item.seat, sourceId));
        return id && hasEnemyType(state, id, ctx) && state.cards[id]?.zone === "engaged" && !immuneTo(state, id, sourceId, ctx) ? [id] : [];
      }
      const seats = target.who === "actor" ? [item.seat] : livingSeats(state);
      return seats
        .flatMap((seat) => state.seats[seat]?.engaged ?? [])
        .filter((id) => hasEnemyType(state, id, ctx) && !immuneTo(state, id, sourceId, ctx))
        .filter((id) => !target.trait || hasTrait(state, id, target.trait, ctx))
        .filter((id) => !target.keyword || hasKeyword(state, id, target.keyword, ctx.cards));
    }
    case "AttachSelf": {
      const code = sourceId ? state.cards[sourceId]?.code : undefined;
      const unlimited = (instruction.to.kind === "character" || instruction.to.kind === "hero") && instruction.to.unlimited === true;
      const free = (id: string): boolean => (unlimited || !(state.cards[id]?.attachments ?? []).some((other) => state.cards[other]?.code === code)) && (code == null || !attachBlocked(state, ctx, id, code, sourceId));
      // The character the event is about, or the defender: one host, nobody asked (families/wilderland/attach-event.ts).
      if (instruction.to.kind === "subject" || instruction.to.kind === "defender") return [eventCharacterHost(state, instruction.to.kind, sourceId ?? null, ctx)].filter((id): id is string => id != null);
      if (instruction.to.kind === "character") {
        const { trait, name } = instruction.to;
        const hosts = livingSeats(state).flatMap((seat) => characters(state, seat, ctx.cards)).filter((id) => (trait == null || hasTrait(state, id, trait, ctx)) && (name == null || printedOf(ctx.cards, state.cards[id]?.code ?? "").name === name) && free(id));
        if (instruction.to.control !== "mostAttachments") return hosts;
        const most = Math.max(0, ...hosts.map((id) => state.cards[id]?.attachments.length ?? 0));
        return hosts.filter((id) => (state.cards[id]?.attachments.length ?? 0) === most);
      }
      if (instruction.to.kind === "hero") {
        const seat = attachSeat(state, instruction, item.seat, sourceId);
        const hosts = seat == null ? [] : attachHeroHosts(state, instruction.to, seat, ctx).filter(free);
        // "The hero with the most attachments" (18027:A:1): among the heroes the card is not on, those holding the most.
        const most = Math.max(0, ...hosts.map((id) => state.cards[id]?.attachments.length ?? 0));
        return instruction.to.control === "mostAttachments" ? hosts.filter((id) => (state.cards[id]?.attachments.length ?? 0) === most) : hosts;
      }
      // A Ship objective: the Limit-1 check of a hero or enemy host does not apply (a ship may carry more than one Taking on Water).
      if (instruction.to.kind === "ship") return instruction.to.defender ? defendingShip(state, ctx) : instruction.to.committed ? controlledShips(state, ctx).filter((id) => (state.sea?.committed ?? []).includes(id)) : controlledShips(state, ctx);
      // An attackingEnemy host is attached inline by the wilderland family (18018:A:2), never offered here.
      if (instruction.to.kind !== "enemy") return [];
      const trait = instruction.to.trait;
      const enemies = [...state.staging, ...livingSeats(state).flatMap((seat) => state.seats[seat]?.engaged ?? [])].filter((id) => hasEnemyType(state, id, ctx) && hasTrait(state, id, trait, ctx) && free(id));
      return instruction.to.challenge === true ? mostHitPointsLeft(state, enemies, ctx) : enemies;
    }
    case "SearchMove":
    case "SearchReveal": {
      const found = searchable(state, instruction, ctx);
      const data = topFrame(state)?.data;
      // "One of those enemies must be Corsair Captain, if able" (145030:A:3): the requirement is met once an earlier search of this effect has found a card with that code (the frame's picked cards, kept by applyTargeted).
      const met = instruction.verb === "SearchMove" && instruction.require != null && data?.kind === "effect" && (data.picked ?? []).some((id) => state.cards[id]?.code === instruction.require);
      const picked = instruction.verb === "SearchMove" && instruction.requireFor === "picked" ? lastPickedSeat(state) : null;
      const required = instruction.verb === "SearchMove" && instruction.require && !met && (picked == null || picked === item.seat) ? searchable(state, { code: instruction.require }, ctx) : [];
      if (required.length > 0) return required;
      if (instruction.verb !== "SearchMove" || !instruction.different) return found;
      // A different title: not one an earlier search of this effect has found.
      // An empty Pick leaves "" in `picked`: only a card in the game has a title.
      const taken = new Set((data?.kind === "effect" ? [...(data.picked ?? []), ...(data.found ?? [])] : []).flatMap((id) => { const picked = state.cards[id]; return picked == null ? [] : [printedOf(ctx.cards, picked.code).name]; }));
      return found.filter((id) => !taken.has(printedOf(ctx.cards, state.cards[id]?.code ?? "").name));
    }
    case "ShuffleIntoDeck":
      return searchable(state, instruction, ctx, ["encounterDiscard"]);
    case "DiscardRestricted":
      return sourceId ? notMounts(state, restrictedAttachments(state, sourceId, ctx), ctx) : [];
    case "ShuffleOutOfPlayIntoEncounterDeck":
      return outOfPlayChoices(state, instruction.code);
    case "BarAttack":
      // The enemy a card reference names (the card an `Each` picked), engaged with the seat and not immune to the effect: nobody is asked.
      if (instruction.target) {
        const named = refCard(state, instruction.target, frameScope(state, item.seat, sourceId));
        return named && targetCandidates(state, { ...instruction, scope: instruction.scope ?? "own" }, item.seat, ctx).includes(named) ? [named] : [];
      }
      return targetCandidates(state, instruction, item.seat, ctx);
    case "ReadyHero":
    case "PlaceProgressOnLocation":
      return targetCandidates(state, instruction, item.seat, ctx);
    default:
      return [];
  }
}

// The first of the enemies with the most hit points left (the opposing team's choice of host, docs/scenarios/standalone-scenarios/the-wizards-quest.md, The Wizard's Quest, reading 3).
function mostHitPointsLeft(state: ScenarioState, ids: readonly string[], ctx: ReduceContext): string[] {
  const left = (id: string): number => {
    const instance = state.cards[id];
    return instance ? modifiedStat(state, instance, "hitPoints", ctx.cards) - instance.damage : 0;
  };
  const best = ids.reduce<string | undefined>((top, id) => (top == null || left(id) > left(top) ? id : top), undefined);
  return best == null ? [] : [best];
}

function picksOne(instruction: Instruction): boolean {
  if (instruction.verb === "ReturnToStaging") return instruction.target.kind === "engagedEnemies" && instruction.target.pick === "choose";
  // "Add each Nazgûl enemy found": every match goes, and nobody chooses.
  if (instruction.verb === "SearchMove" || instruction.verb === "ShuffleIntoDeck") return instruction.each !== true;
  return true;
}

export function targeted(state: ScenarioState, item: QueueItem, frame: Frame, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  // The enemy was chosen before, and the answer now is the player it cannot attack.
  if (item.instruction.verb === "BarAttack" && item.instruction.enemy != null) return applyTargetVerb(state, item.instruction, item.instruction.enemy, frame.cardId, seatOf(item.chosen ?? "") ?? item.seat, ctx, steps);
  const found = candidates(state, item, frame.cardId, ctx);
  let ids = found;
  let seeded = state;
  if (item.chosen) {
    ids = [item.chosen];
  } else if (item.instruction.verb === "ShuffleOutOfPlayIntoEncounterDeck") {
    // On an encounter or quest effect the first player picks among the choices (rr.first-player).
    if (found.length > 1) return askTarget(state, { ...item, seat: state.firstPlayer }, found);
    ids = found.slice(0, 1);
  } else if ((item.instruction.verb === "SearchMove" || item.instruction.verb === "SearchReveal") && item.instruction.byChallenge === true) {
    // "The opposing team searches" (docs/scenarios/standalone-scenarios/the-wizards-quest.md, The Wizard's Quest, reading 3): nobody is asked; the card that gives the players the greatest challenge is found. `each` takes every card, as it does without a choice.
    const taken = item.instruction.verb === "SearchMove" && item.instruction.each === true ? found : [greatestChallenge(state, found, ctx)].filter((id): id is string => id != null);
    ids = taken;
  } else if (item.instruction.verb === "SearchMove" && frame.frame === "setup" && found.length > 1 && flagged(state, "table", "setupSearchRandom")) {
    // "When choosing a Dol Amroth objective to put into play during setup, players must choose randomly" (905301:A:2): nobody is asked, the game's seed picks among the cards found.
    const drawn = shuffleIds(found, state.seed, state.seedCursor);
    ids = drawn.ids.slice(0, 1);
    seeded = { ...state, seedCursor: drawn.cursor };
  } else if (picksOne(item.instruction)) {
    const distinct = distinctChoices(state, found);
    const chooser = item.instruction.verb === "ShuffleIntoDeck" && item.instruction.who === "firstPlayer" ? state.firstPlayer : attachHostChooser(state, item.instruction, attachSeat(state, item.instruction, item.seat, frame.cardId) ?? item.seat);
    if (distinct.length > 1) return askTarget(state, { ...item, seat: chooser }, distinct);
    ids = found.slice(0, 1);
  }
  const applied = applyTargeted(seeded, item, ids, frame.cardId, ctx, steps);
  // A search of the encounter deck looks at its cards (901506:A:1, families/encounter/looked.ts), also a full search that finds none.
  const searched = (item.instruction.verb === "SearchMove" || item.instruction.verb === "SearchReveal") && state.encounterDeck.length > 0;
  const looked = searched ? announceLooked(applied, ctx, item.seat) : applied;
  return (item.instruction.verb === "SearchReveal" || item.instruction.verb === "SearchMove") && item.instruction.full === true && ids.length === 0 ? markShort(looked, ctx) : looked;
}

function applyTargeted(
  state: ScenarioState,
  item: QueueItem,
  ids: readonly string[],
  sourceId: string | null,
  ctx: ReduceContext,
  steps: EngineStep[],
): ScenarioState {
  const instruction = item.instruction;
  const first = ids[0];
  switch (instruction.verb) {
    case "ReturnToStaging": {
      let next = state;
      let count = 0;
      for (const id of ids) {
        if (!next.cards[id]) continue;
        const engaged = next.cards[id]?.zone === "engaged";
        next = updateCard(moveCard(next, id, { zone: "staging" }), id, { controller: null });
        if (engaged) steps.push({ kind: "returnToStaging", enemyId: id, cause: currentCause(steps, UNATTRIBUTED) });
        // "After an enemy enters the staging area" hears an engaged enemy that comes back (146017:A:1); only a game with such a record queues it.
        if (engaged && gameReads(next, ctx, '"trigger":"returnedToStaging"')) next = queueEvent(next, { trigger: "returnedToStaging", seat: item.seat, cardId: id });
        count += 1;
      }
      const data = topFrame(next)?.data;
      return data?.kind === "effect" ? patchTop(next, { data: { ...data, returned: data.returned + count } }) : next;
    }
    case "AttachSelf":
      if (!first || !sourceId) return state;
      return instruction.announces === true ? queueEvent(attachSelf(state, sourceId, first, ctx), { trigger: "attached", seat: item.seat, subject: sourceId, other: first }) : attachSelf(state, sourceId, first, ctx);
    case "SearchMove": {
      let next = state;
      for (const id of instruction.each ? ids : ids.slice(0, 1)) {
        // "Put it into play engaged with you" (41013:A:1): the searching player engages it as it enters play (rr.engaged), so Forced effects
        // that hear an engagement hear this one.
        if (instruction.to === "engaged") {
          next = moveEncounter(next, id, "engaged", (instruction.engagedSeat === "picked" ? lastPickedSeat(next) : null) ?? item.seat, ctx, steps);
          continue;
        }
        // Into the encounter discard pile, faceup (903919:A:3).
        if (instruction.to === "encounterDiscard") {
          next = updateCard(moveCard(next, id, { zone: "encounterDiscard" }), id, { face: "up" });
          continue;
        }
        // Into the Stormcaller's area (dcce.stormcallers-area).
        if (instruction.to === "stormcallerArea") {
          next = updateCard(moveCard(next, id, { zone: "stormcallerArea" }), id, { face: "up" });
          continue;
        }
        // Into the searching seat's own staging area once stages are separate (families/breaking/areas.ts). A card found facedown is turned faceup: one the
        // encounter discard pile was shuffled back into the deck with lies facedown (rr.running-out-of-cards, resetEncounterDeck). A side it shows (A or B) stays.
        const facedown = next.cards[id]?.face === "down";
        const wasInPlay = inPlay(next.cards[id]?.zone ?? "removed");
        next = instruction.to === "staging" ? moveCard(next, id, stagingDest(next, item.seat)) : moveCard(next, id, { zone: "engaged", seat: state.firstPlayer });
        // A card put into play engaged with the first player raises no `engaged` event, but a Looter enemy still resolves its keyword (alep.looter-x).
        if (instruction.to === "engagedFirstPlayer") next = eorlPutEngaged(next, id, state.firstPlayer, ctx, steps);
        if (instruction.each || facedown) next = updateCard(next, id, { face: turnedUp(next, id) });
        // A card found out of play enters play: the cards that hear a search put a card into play hear it (Quiet the Spirits, 10109:A:1); `encounterEnteredPlay` is left to the other ways in.
        // An enemy with the ambush keyword found in the encounter deck or discard pile is added to the staging area from outside play, so it makes its ambush checks (dwd.ambush): only it is announced as added.
        if (!wasInPlay && instruction.to === "staging" && hasKeyword(next, id, "ambush", ctx.cards)) next = queueEvent(next, { trigger: "addedToStaging", seat: item.seat, cardId: id });
        if (!wasInPlay && listens(next, ctx, "searchedIntoPlay")) next = queueEvent(next, { trigger: "searchedIntoPlay", seat: item.seat, subject: id });
      }
      // A search that adds to `picked` also tells a later `different` search which titles are taken: only a `different` filter reads `found`, but it must see every earlier search of the frame (301035:A:1, whose first search is not `different`).
      const data = topFrame(next)?.data;
      const moved = instruction.each ? ids : ids.slice(0, 1);
      return (instruction.different || instruction.remember || instruction.require) && data?.kind === "effect" ? patchTop(next, { data: { ...data, picked: [...(data.picked ?? []), ...moved], found: [...(data.found ?? []), ...moved] } }) : next;
    }
    case "SearchReveal":
      return first ? startReveal(state, seatFor(state, instruction.who, item.seat), ctx, steps, first, { engage: instruction.to === "engaged", fromDiscard: state.cards[first]?.zone === "encounterDiscard" || state.cards[first]?.zone === "victory" }) : state;
    case "ShuffleIntoDeck":
      // Every copy goes into the deck, which is shuffled once.
      if (instruction.each === true) return ids.length > 0 ? shuffleEncounterDeck(ids.reduce((next, id) => (next.cards[id] ? updateCard(moveCard(next, id, { zone: "encounterDeck" }), id, { face: "down" }) : next), state)) : state;
      return first ? shuffleIntoEncounterDeck(state, first) : state;
    case "ShuffleOutOfPlayIntoEncounterDeck":
      return first ? shuffleIntoEncounterDeck(state, first) : state;
    case "DiscardRestricted": {
      // To the discard pile of its originating deck, or back to the staging area when its text returns it (families/objectives/claimed.ts).
      const card = first ? state.cards[first] : undefined;
      const to = card ? discardDestination(card, printedOf(ctx.cards, card.code)) : null;
      return first && to ? sendAway(state, first, to) : state;
    }
    case "BarAttack": {
      // "Choose an enemy engaged with a player. That enemy cannot attack that player" (Feint, 01034:A:1): an enemy considered engaged with several players can be chosen for any of them, so the acting player says which.
      const seats = first && instruction.scope === "any" ? protectableSeats(state, first) : [];
      if (first && seats.length > 1) return askTarget(state, { ...item, instruction: { ...instruction, enemy: first }, chosen: null }, seats.map((seat) => `seat:${seat}`));
      return applyTargetVerb(state, instruction, first, sourceId, item.seat, ctx, steps);
    }
    case "ReadyHero":
    case "PlaceProgressOnLocation":
      return applyTargetVerb(state, instruction, first, sourceId, item.seat, ctx, steps);
    default:
      return state;
  }
}

/** The card attaches to its host, faceup, and the families hear it (the Ship objective a Taking on Water attaches to is noted by the sea family). */
export function attachSelf(state: ScenarioState, id: string, host: string, ctx: ReduceContext): ScenarioState {
  if (!state.cards[id]) return state;
  const attached = attachTo(moveCard(state, id, { zone: "attached" }), id, host);
  return familyAttached(updateCard(attached, id, { face: "up" }), id, host, ctx);
}

// The seat whose heroes an AttachSelf to a hero offers and who chooses among them: the player the effect picked for `control: "picked"`
// ("attach this card to one of that player's heroes", 900106:A:1: the last player picked, though cards were picked since; null when no
// player is picked), otherwise the seat the item runs for.
function attachSeat(state: ScenarioState, instruction: Instruction, itemSeat: number, sourceId: string | null): number | null {
  if (instruction.verb !== "AttachSelf" || instruction.to.kind !== "hero" || instruction.to.control !== "picked") return itemSeat;
  const player = (frameScope(state, itemSeat, sourceId).picked ?? []).findLast((entry) => entry.startsWith("seat:"));
  return player ? Number(player.slice("seat:".length)) : null;
}
