// Rules: emce.side-quests, emce.side-quests-in-play, rr.first-player, rr.attacks-outside-the-combat-phase, rr.damage (data/rules/entries.json); ledger lines 19066:A:2, 19067:A:2, 19075:A:1, 19076:A:1, 19083:B:1.
// Fire in the Night's choices on the live sheet (docs/design-system-table.md, Choice tray): each says the number, the side of the table and the player. The first player's question at the beginning of the quest phase names the side quests in the staging area
// and what each is worth; one player's choice leads with "Player N:" two-handed (`owned`, so the sheet adds no "Player N chooses."), solo it has no lead. Pure.
import type { Instruction } from "../../../catalog/boundary.ts";
import { BELDIS_BOXES } from "../../../catalog/ally-lines.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { flagged } from "../../../rules/core/state.ts";
import { MAIN_QUEST } from "../../../rules/families/wilderland/night.ts";
import { sideQuestPoints } from "../../../rules/families/wilderland/night-quest.ts";
import type { CardInstance, ScenarioState } from "../../../rules/core/state.ts";
import type { GameEvent } from "../../../rules/windows/frame-types.ts";
import type { ReduceContext } from "../../../rules/interpret/interpret.ts";
import { stormHidden, stormName } from "../../readouts/mordor/nurn-cards.ts";
import { undefendedDamage } from "../../store/foresight.ts";

import type { BranchNow } from "./aflame.ts";
import type { ChoiceNames, PickWords } from "../choice.ts";
import { seatSays } from "../seat.ts";
import { beaconKeepWords } from "../../readouts/eorl/beacon.ts";

type Choose = Extract<Instruction, { verb: "Choose" }>;
type Facts = { game: ScenarioState; ctx: ReduceContext; options: readonly string[] };
type Kind = "current" | "thrall" | "orc" | "fortify";

const HILL = "Hrogar's Hill";

// Which of the scenario's choices a Choose is, from the instructions of its options; null for another Choose.
function kindOf(choose: Choose): Kind | null {
  const [first, second] = choose.options;
  // The first player's choice of the current quest: the main quest (absent while the table holds `mainNotChoosable`) and side quests to make current.
  if (first && choose.options.every((option) => option.id === MAIN_QUEST || option.instructions[0]?.verb === "MakeCurrentQuest") && choose.options.some((option) => option.id !== MAIN_QUEST)) return "current";
  if (!first || !second) return null;
  const damages = (option: Choose["options"][number], amount: number): boolean => option.instructions.some((step) => step.verb === "DamageCard" && step.target === "questStage" && step.amount === amount);
  if (choose.options.length === 2 && first.id === "hill" && second.id === "attack" && damages(first, 3) && second.instructions[0]?.verb === "ImmediateAttackBy") return "thrall";
  if (choose.options.length === 2 && first.id === "hero" && second.id === "hill" && damages(second, 3) && first.instructions.some((step) => step.verb === "DamageCard" && step.amount === 2)) return "orc";
  if (choose.options.length === 2 && first.id === "draw" && second.id === "resources" && first.instructions[0]?.verb === "Draw" && second.instructions[0]?.verb === "HeroesGainResources") return "fortify";
  return null;
}

const drawOf = (choose: Choose): number => {
  const step = choose.options[0]?.instructions[0];
  return step?.verb === "Draw" && typeof step.amount === "number" ? step.amount : 3;
};

const hillDamage = (choose: Choose, id: string): number => {
  const step = choose.options.find((option) => option.id === id)?.instructions.find((entry) => entry.verb === "DamageCard");
  return step?.verb === "DamageCard" && typeof step.amount === "number" ? step.amount : 3;
};

const THRALL = "19075";
// The Attack of The Dragon's Thrall (the card asking when it is in the game, else the printed card), for the attack the second choice makes.
function thrallAttack(game: ScenarioState, ctx: ReduceContext, source?: string | null): number | null {
  const card = source ? game.cards[source] : undefined;
  return card ? modifiedStat(game, card, "attack", ctx.cards) : (printedOf(ctx.cards, THRALL).attack ?? null);
}

/** What each side quest the first player may choose holds now: "3 of 10 progress", and, for a side quest whose own record makes Dagnir attack as it becomes the current quest (19066:A:2), that attack. Null with no such option. */
export function nightQuestsNow(game: ScenarioState, ctx: ReduceContext, choose: Choose): Record<string, string> | null {
  const found: Record<string, string> = {};
  for (const option of choose.options) {
    const step = option.instructions[0];
    const quest = step?.verb === "MakeCurrentQuest" ? game.cards[step.card] : undefined;
    if (!quest) continue;
    // A Storm the Castle lying on its A side shows no quest points: they are printed on the B side, which stays hidden until the flip.
    const points = stormHidden(game, quest) ? null : sideQuestPoints(game, quest, ctx.cards);
    const attacks = ctx.effects.some((effect) => effect.cardCode === quest.code && effect.trigger === "becameCurrentQuest" && effect.instructions.some((entry) => entry.verb === "AttackFromStaging"));
    found[option.id] = `${points == null ? `${quest.progress} progress` : `${quest.progress} of ${points} progress`}${attacks ? "; Dagnir then attacks the first player" : ""}`;
  }
  return Object.keys(found).length > 0 ? found : null;
}

/** Whether a Choose is the first player's choice of the current quest at the beginning of the quest phase (emce.side-quests-in-play). */
export const nightIsCurrentChoice = (choose: Choose): boolean => kindOf(choose) === "current";

// In The Siege of Erebor two players may each hold a side quest of one title (Double Back): each row names its owner.
function siegeOwnerName(game: ScenarioState, ctx: ReduceContext, choose: Choose, quest: CardInstance): string | null {
  if (!game.siege || quest.owner == null) return null;
  const name = printedOf(ctx.cards, quest.code).name;
  const twins = choose.options.filter((option) => {
    const step = option.instructions[0];
    return step?.verb === "MakeCurrentQuest" && game.cards[step.card]?.code === quest.code;
  });
  return twins.length > 1 ? `${name} (Player ${quest.owner + 1}'s)` : null;
}

/** The names the first player's choice of the current quest gives the side quests that share a title with no B side to tell them apart ("1st Storm the Castle"): by option id; null with none. */
export function nightQuestNames(game: ScenarioState, ctx: ReduceContext, choose: Choose): Record<string, string> | null {
  const found: Record<string, string> = {};
  for (const option of choose.options) {
    const step = option.instructions[0];
    const quest = step?.verb === "MakeCurrentQuest" ? game.cards[step.card] : undefined;
    const named = quest ? (stormName(game, quest.id, printedOf(ctx.cards, quest.code).name) ?? siegeOwnerName(game, ctx, choose, quest)) : null;
    if (named) found[option.id] = named;
  }
  return Object.keys(found).length > 0 ? found : null;
}

/** The main quest card the first player's question is about, and whether it cannot be the current quest in the quest phase (Secrets of Rhudaur, 10094:B:3): declining the side quests then leaves no current quest. Null for another Choose. */
export function nightMainNow(game: ScenarioState, ctx: ReduceContext, choose: Choose): { name: string; barred: boolean; offered: boolean; progress: number; held?: string } | null {
  if (kindOf(choose) !== "current") return null;
  // In The Siege of Erebor the main quest is the one of the first player's stage (the table holds no single quest stage).
  const at = game.siege?.at[game.firstPlayer];
  const sieged = game.siege && at != null ? game.siege.stages[at]?.quest : undefined;
  const stage = game.questStage ? game.cards[game.questStage] : sieged ? game.cards[sieged] : undefined;
  const keep = beaconKeepWords(game);
  const held = keep ? { held: keep } : {};
  return stage ? { name: printedOf(ctx.cards, stage.code).name, barred: flagged(game, stage.id, "cannotBeCurrentQuest"), offered: choose.options.some((option) => option.id === MAIN_QUEST), progress: stage.progress, ...held } : null;
}

/** The sentence over a Choose of Fire in the Night: the first player's choice of the current quest (emce.side-quests-in-play), The Dragon's Thrall (19075:A:1), Orc of the Flame (19076:A:1) and Fortify the Defense (19067:A:2). Null for any other Choose. */
export function nightChooseNote(choose: Choose, game: ScenarioState, ctx: ReduceContext, names: ChoiceNames, source?: string | null): string | null {
  const kind = kindOf(choose);
  if (!kind) return null;
  const { say, seat } = seatSays(game);
  // A sentence led by the card that asks: "Player 1, Orc of the Flame: deal ..." (one colon), solo "Orc of the Flame: deal ...".
  const titled = (name: string, text: string): string => (game.seatCount > 1 ? `Player ${seat + 1}, ${name}: ${text}` : `${name}: ${text}`);
  if (kind === "current") {
    const quests = choose.options.filter((option) => option.id !== MAIN_QUEST).length;
    const main = nightMainNow(game, ctx, choose);
    const side = quests === 1 ? "the side quest in the staging area" : `1 of the ${quests} side quests in the staging area`;
    // The main quest is not on the list (the table holds `mainNotChoosable`): a side quest must be chosen, and the note says why the main quest is not offered.
    if (main && !main.offered) return say(`choose ${side} to be the current quest until the end of the phase. ${main.name} has ${main.progress} progress: it cannot be the current quest. Progress goes on the active location first, then on the side quest chosen. Progress beyond its quest points is discarded.`);
    if (main?.barred) return say(`make ${side} the current quest until the end of the phase, or have no current quest this phase? ${main.name} cannot be the current quest. Progress goes on the active location first, then on the side quest chosen; with no current quest, progress beyond the active location's quest points is discarded.`);
    const name = main?.name ?? HILL;
    return say(`make ${side} the current quest until the end of the phase, or keep ${name}? Progress goes on the active location first, then on the current quest instead of ${name}. Progress beyond its quest points is discarded.`);
  }
  if (kind === "thrall") {
    const name = source ? names.card(source) : "The Dragon's Thrall";
    const attack = thrallAttack(game, ctx, source);
    return say(`${name} has engaged you. Deal ${hillDamage(choose, "hill")} damage to ${HILL}, or it makes an immediate attack against you${attack == null ? "" : ` (Attack ${attack})`}?`);
  }
  if (kind === "orc") return titled(source ? names.card(source) : "Orc of the Flame", `deal 2 damage to a hero you control, or ${hillDamage(choose, "hill")} damage to ${HILL}?`);
  return say(`${source ? names.card(source) : "Fortify the Defense"} is defeated. Draw ${drawOf(choose)} cards, or each hero you control gains 1 resource?`);
}

/** The row of an option of that Choose, or null for another. */
export function nightBranchWords(choose: Choose, optionId: string, names: ChoiceNames, source?: string | null, now?: BranchNow): string | null {
  const kind = kindOf(choose);
  if (!kind) return null;
  if (kind === "current") {
    if (optionId === MAIN_QUEST) return now?.main?.barred ? "Have no current quest this phase" : `Keep ${now?.main?.name ?? HILL} as the current quest${now?.main?.held ? ` (${now.main.held})` : ""}`;
    const held = now?.quests?.[optionId];
    return `Make ${now?.named?.[optionId] ?? names.card(optionId)} current${held ? ` (${held})` : ""}`;
  }
  // `source` is the card's name, as the branch words are handed it.
  if (kind === "thrall") return optionId === "hill" ? `Deal ${hillDamage(choose, "hill")} damage to ${HILL}` : `${source ?? "The Dragon's Thrall"} makes an immediate attack against you`;
  if (kind === "orc") return optionId === "hero" ? "Deal 2 damage to a hero you control" : `Deal ${hillDamage(choose, "hill")} damage to ${HILL}`;
  return optionId === "draw" ? `Draw ${drawOf(choose)} cards` : "Each hero you control gains 1 resource";
}

/** The sentence a pick of Fire in the Night asks (19083:B:1): the enemy that attacks Hrogar's Hill, named when the pick leaves only one, or null for another. The first player is asked, and may then declare a defender. */
export function nightAsk(instruction: Instruction, _source: string | null, names: ChoiceNames, next: Instruction | undefined, facts: Facts | undefined): PickWords | null {
  if (instruction.verb !== "Pick" || next?.verb !== "AttackStage") return null;
  const game = facts?.game;
  const says = game ? seatSays(game) : null;
  const only = facts?.options.length === 1 ? facts.options[0] : undefined;
  const text = `the enemy that attacks ${HILL}${only ? ` (${names.card(only)})` : ""}. You may then declare a defender. The damage left undefended, and the damage beyond a defender's hit points, is dealt to ${HILL}.`;
  return says ? { verb: "Attack", prompt: says.say(`choose ${text}`), ...says.owned } : { verb: "Attack", prompt: `Choose ${text}` };
}

/**
 * The sentence over the defense sheet of an attack whose damage goes to Hrogar's Hill (the sheet's title already names the attacker). The attack the stage makes (19083:B:1, rr.attacks-outside-the-combat-phase) is the first player's to defend, deals no shadow card, and puts the damage no defender takes, and
 * the damage beyond a defender's hit points, on the Hill; The Dragon's Fury (19081:A:1) has its shadow card and only the undefended damage go there. `caution` arms Leave undefended when the damage fills the Hill. Null for any other attack.
 */
export function nightStageAttack(game: ScenarioState, ctx: ReduceContext, enemyId: string, defenders: number): { note: string; caution?: string } | null {
  const hill = game.questStage ? game.cards[game.questStage] : undefined;
  const enemy = game.cards[enemyId];
  if (!game.pendingAttack?.toStage || game.pendingAttack.undefended || !hill || !enemy) return null;
  const seat = game.window?.kind === "defense" ? game.window.seat : game.firstPlayer;
  const points = modifiedStat(game, hill, "questPoints", ctx.cards);
  const damage = undefendedDamage(game, ctx, enemyId);
  const holds = `${HILL} holds ${hill.damage} of ${points} damage.`;
  const caution = hill.damage + damage >= points ? { caution: `Tap again: ${HILL} holds ${points} damage and the game is lost` } : {};
  const { say } = seatSays(game, seat);
  // The attack the stage makes: no shadow card, and the excess beyond the defender goes to the Hill too.
  if (game.pendingAttack.excessToStage && !enemy.shadowId) {
    const choice = defenders > 0 ? `A defender takes the attack minus its Defense; damage beyond its hit points goes to ${HILL}. Leave it undefended and all ${damage} damage is dealt to ${HILL}.` : `No character can defend: all ${damage} damage is dealt to ${HILL}.`;
    return { note: say(`No shadow card is dealt. ${choice} ${holds}`), ...caution };
  }
  const choice = defenders > 0 ? `Choose a defender, or leave it undefended. Left undefended, its ${damage} damage (before its shadow card) is dealt to ${HILL}, not to a character.` : `No character can defend: the ${damage} damage, before its shadow card, is dealt to ${HILL}, not to a character.`;
  return { note: say(`${choice} ${holds}`), ...caution };
}

/** The suffix of a defender's row in the attack on Hrogar's Hill when its hit points are exceeded ("+2 to Hrogar's Hill"), and the caution when that fills the Hill. Null when the damage stays on the defender or does not go on to the Hill. */
export function nightDefenderExcess(game: ScenarioState, ctx: ReduceContext, defenderId: string, damage: number): { suffix: string; caution?: string } | null {
  const hill = game.questStage ? game.cards[game.questStage] : undefined;
  const defender = game.cards[defenderId];
  if (!game.pendingAttack?.excessToStage || !hill || !defender || defenderId === hill.id) return null;
  const excess = damage - Math.max(0, modifiedStat(game, defender, "hitPoints", ctx.cards) - defender.damage);
  if (excess <= 0) return null;
  const points = modifiedStat(game, hill, "questPoints", ctx.cards);
  return { suffix: ` · +${excess} to ${HILL}`, ...(hill.damage + excess >= points ? { caution: `Tap again: ${HILL} holds ${points} damage and the game is lost` } : {}) };
}

/** The sentence over the Response window of a defeated side quest (emce.side-quests-in-play), when one of the Responses offered is its own: the side quest goes to the victory display, the quest deck does not advance, and the first player uses the Response or passes it. Null for another event. */
export function nightResponseNote(game: ScenarioState, names: Pick<ChoiceNames, "card">, event: GameEvent | null, offered: readonly string[]): string | null {
  const quest = event?.trigger === "questDefeated" && event.cardId && offered.includes(event.cardId) ? game.cards[event.cardId] : undefined;
  if (!quest) return null;
  const seat = game.window?.kind === "response" ? game.window.seat : game.firstPlayer;
  return seatSays(game, seat).say(`${names.card(quest.id)} is defeated and goes to the victory display; ${HILL} does not advance. Use its Response, or pass to give it up.`);
}

/** The sentence under an Action that marks a box beside Beldis (MarkBeldisUse, 12188:A:1): how many of the acting player's four boxes beside her in the campaign log are left, and that a win records the mark. Null for another card's Action. */
export function nightActionNote(game: ScenarioState, effect: { instructions: readonly Instruction[] }): string | null {
  const marks = effect.instructions.some((step) => step.verb === "MarkBeldisUse");
  if (!marks) return null;
  const seat = game.activeSeat;
  const left = BELDIS_BOXES - (game.campaignFacts?.beldisUses?.[seat] ?? 0);
  return `${game.seatCount > 1 ? `Player ${seat + 1}: ` : ""}${left} of ${BELDIS_BOXES} boxes beside Beldis ${left === 1 ? "is" : "are"} left. Using her marks one in the campaign log if you win.`;
}
