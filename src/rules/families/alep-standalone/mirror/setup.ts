// Rules: alep.the-mirror-of-galadriel-modular, alep.faq-the-mirror-of-galadriel-before-player-setup (data/rules/entries.json); ledger line 505005:A:1. Before Player Setup (after the opening hands, before the Setup lines of the heroes) the first player chooses the Scenario, the Villain,
// the Wave 1 and the Wave 2 objective, the others leave the game, and the Setup effects of the four chosen objectives resolve in that order.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { pushCardEffects } from "../../../interpret/effect-frames.ts";
import { runInstruction } from "../../../interpret/interpret.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import { effectsOf } from "../../../windows/listen.ts";
import type { Focus } from "../../index.ts";
import { printedOf } from "../../../core/printed.ts";
import { waveOf } from "./faces.ts";
import { MODULES, mirrorOf, type Module } from "./types.ts";
import type { StartScenario } from "../../../setup/setup.ts";

/** The stage 1A of the box: its Setup is the module choice. */
export const FIRST_STAGE = "505005";

// The Scenario and Villain objectives of the box. The Wave objectives are the cards that print a Wave trait (their side B, faces.ts).
const SCENARIOS: ReadonlySet<string> = new Set(["505020", "506069"]);
const VILLAINS: ReadonlySet<string> = new Set(["505043", "506072"]);
// The Wave objectives of encounter sets the app does not hold (The Shire's Reckoning): never offered (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel).
const UNOFFERED: ReadonlySet<string> = new Set(["505031", "505041", "505042"]);

const waveCode = (ctx: ReduceContext, code: string, wave: string): boolean => waveOf(printedOf(ctx.cards, code).traits) === wave && !UNOFFERED.has(code);
const OF: Readonly<Record<Module, (ctx: ReduceContext, code: string) => boolean>> = {
  scenario: (_ctx, code) => SCENARIOS.has(code),
  villain: (_ctx, code) => VILLAINS.has(code),
  wave1: (ctx, code) => waveCode(ctx, code, "Wave 1"),
  wave2: (ctx, code) => waveCode(ctx, code, "Wave 2"),
};
const ANY = (ctx: ReduceContext, code: string): boolean => SCENARIOS.has(code) || VILLAINS.has(code) || waveOf(printedOf(ctx.cards, code).traits) != null;
const OUT = new Set(["encounterDeck", "setAside"]);
/** Easy Mode (506068): "To play easy mode, attach this card to Siege of Middle-earth." The app's Easy difficulty plays it; any other game removes it with the objectives not chosen. */
export const EASY_MODE = "506068";

const offered = (state: ScenarioState, ctx: ReduceContext, module: Module): string[] =>
  Object.values(state.cards)
    .filter((card) => OUT.has(card.zone) && OF[module](ctx, card.code))
    .map((card) => card.id);

/** Before Player Setup: the box's own question, pushed once before the heroes' Setup lines (rr.setup). The state is returned as it is for any other game and once it has been pushed. */
export function pushModules(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const stage = state.questStage ? state.cards[state.questStage] : undefined;
  if (stage?.code !== FIRST_STAGE || state.mirror?.begun) return state;
  const own = effectsOf(ctx, FIRST_STAGE).filter((effect) => effect.timing === "setup");
  // The cards the scenario sets aside (the objectives to choose among, the encounter sets they build the deck from) are dealt before the choice, ahead of the heroes' Setup lines.
  let dealt = state;
  for (const instruction of state.setup) {
    dealt = runInstruction(dealt, instruction, { seat: dealt.firstPlayer, sourceId: dealt.questStage }, ctx, steps);
    if (dealt.failure || dealt.lost) return dealt;
  }
  const marked: ScenarioState = { ...dealt, setup: [], mirror: { ...mirrorOf(dealt), begun: true } };
  return pushCardEffects(marked, "setup", stage.id, marked.firstPlayer, false, own, ctx, steps);
}

/** ChooseModuleObjectives: the first player picks each module in turn; a module with one objective is taken, one with none stays empty. The instruction runs again with each answer. */
export function chooseModules(state: ScenarioState, instruction: InstructionOf<"ChooseModuleObjectives">, focus: Focus, ctx: ReduceContext): ScenarioState {
  let next = state;
  let chosen: string | undefined = focus.chosen ?? undefined;
  for (const module of MODULES) {
    const held = mirrorOf(next).modules;
    if (held[module] != null) continue;
    const options = offered(next, ctx, module);
    const pick = chosen != null && options.includes(chosen) ? chosen : options.length === 1 ? options[0] : undefined;
    if (pick == null) {
      if (options.length === 0) continue;
      return askTarget(next, { instruction, seat: focus.seat, chosen: null }, options);
    }
    if (pick === chosen) chosen = undefined;
    next = { ...next, mirror: { ...mirrorOf(next), modules: { ...held, [module]: pick } } };
    if (module === "villain") next = logsOfVillain(next, pick);
  }
  return next;
}

/** RemoveUnchosenObjectives: every Scenario, Villain and Wave objective that is not chosen leaves the game. */
export function removeUnchosen(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  const keep = new Set(Object.values(mirrorOf(state).modules));
  const easy = state.mirror?.easy === true;
  return Object.values(state.cards)
    .filter((card) => OUT.has(card.zone) && ((ANY(ctx, card.code) && !keep.has(card.id)) || (card.code === EASY_MODE && !easy)))
    .reduce((next, card) => moveCard(next, card.id, { zone: "removed" }), state);
}

/** ResolveChosenObjectives: the Setup effects of the chosen objectives, Scenario first, each one a frame. */
export function resolveChosen(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  // The quest card's Setup record runs again at the start of the game (families/quest/setup.ts revealsPerPlayer): the chosen objectives resolve once.
  if (state.mirror?.resolved) return state;
  let next: ScenarioState = { ...state, mirror: { ...mirrorOf(state), resolved: true } };
  const ids = MODULES.flatMap((module) => mirrorOf(state).modules[module] ?? []);
  // Easy Mode's Setup resolves after the four objectives', so it is pushed first: its card goes on Siege of Middle-earth, which the Scenario's Setup has put into play.
  const easy = state.mirror?.easy === true ? Object.values(state.cards).find((card) => card.code === EASY_MODE && OUT.has(card.zone)) : undefined;
  for (const id of [...(easy ? [easy.id] : []), ...[...ids].reverse()]) {
    const code = state.cards[id]?.code;
    if (!code) continue;
    next = pushCardEffects(next, "setup", id, state.firstPlayer, false, effectsOf(ctx, code).filter((effect) => effect.timing === "setup"), ctx, steps);
  }
  return next;
}

/** The deal's part of the Mirror: each seat's logs by Villain objective, and the app's Easy difficulty (the easy mode of 506068). A deal of any other scenario is returned as it is. */
export function dealMirror(state: ScenarioState, input: StartScenario): ScenarioState {
  if (!input.questDeck.includes(FIRST_STAGE)) return state;
  const logs = input.seats.slice(0, input.seatCount).map((seat) => seat.mirrorLog ?? {});
  const held = logs.some((log) => Object.keys(log).length > 0);
  const easy = input.difficulty === "Easy";
  if (!held && !easy) return state;
  return { ...state, mirror: { ...mirrorOf(state), ...(held ? { logs } : {}), ...(easy ? { easy: true as const } : {}) } };
}

/** The log each seat keeps for the Villain objective chosen: the Mirror log is tied to the Villain (alep.the-mirror-of-galadriel-mirror-log). A game with no logs keeps the log it has. */
function logsOfVillain(state: ScenarioState, villain: string): ScenarioState {
  const logs = state.mirror?.logs;
  const code = state.cards[villain]?.code;
  if (!logs || !code) return state;
  return { ...state, mirror: { ...mirrorOf(state), log: logs.map((log) => [...(log[code] ?? [])]) } };
}
