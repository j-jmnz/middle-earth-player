// What `pnpm effects render` prints: a list of cards (or a scenario's cards) as each card's printed ledger lines with the records that name them rendered as plain English, and the snapshot test that
// compares every playable scenario's text (render/snapshots.test.ts) reads through the same functions.
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import type { Effect } from "../../../../src/catalog/boundary.ts";
import type { Card } from "../../../../src/catalog/card-facts.ts";
import { EFFECTS } from "../../../../src/effects/index.ts";
import type { Log } from "../../../log.ts";
import { loadCards } from "../../load-cards.ts";
import { questDeckCodes, type Placement } from "../../../../src/catalog/scenario-data.ts";
import { dealtCodes, loadCampaigns, loadAnyScenario, loadLedgeredScenarios, nightmareCodes } from "../../load-scenarios.ts";
import { ROOT } from "../../paths.ts";
import { keyOf, lineId, loadLedger } from "../../printed/ledger.ts";
import { withPool } from "../../printed/pool.ts";
import { authoredRelOfScenario } from "../authored-paths.ts";
import { segmentsOf } from "../generate.ts";
import { rulingLines, type Ruling } from "../../rulings/store.ts";
import { renderCard } from "./cards.ts";
import type { Tally } from "./kit.ts";

export type RenderEnv = {
  cards: readonly Card[];
  byCode: ReadonlyMap<string, Card>;
  ledger: ReturnType<typeof withPool>;
  inertIds: ReadonlySet<string>;
  // The designer rulings that name each card (scripts/data/rulings/store.ts), printed under the card when set: `--checks` and `--rulings`.
  rulings?: ReadonlyMap<string, readonly Ruling[]>;
};

export const NIGHTMARE_HEADING = "=== Nightmare deck (the cards the scenario's Nightmare deck adds) ===";

export type Rendered = { text: string; tally: Tally };

// Reads the cards and the ledger once; every render of a run shares them.
export function loadRenderEnv(): RenderEnv {
  const cards = loadCards();
  const ledger = withPool(loadLedger(), cards);
  return {
    cards,
    byCode: new Map(cards.map((card) => [card.code, card])),
    ledger,
    inertIds: new Set(ledger.entries.flatMap((entry) => entry.inert.map((mark) => `${entry.code}:${entry.side}:${mark.line}`))),
  };
}

// A scenario's Nightmare records file: src/effects/authored/nightmare/<box>/<id>.ts, the box being a folder of docs/scenarios (or directly under nightmare/).
const NIGHTMARE_DIR = "src/effects/authored/nightmare";
function nightmareRelOf(scenarioId: string): string | undefined {
  const flat = `${NIGHTMARE_DIR}/${scenarioId}.ts`;
  if (existsSync(path.join(ROOT, flat))) return flat;
  const boxes = readdirSync(path.join(ROOT, NIGHTMARE_DIR), { withFileTypes: true }).filter((entry) => entry.isDirectory());
  return boxes.map((box) => `${NIGHTMARE_DIR}/${box.name}/${scenarioId}.ts`).find((rel) => existsSync(path.join(ROOT, rel)));
}

// The cards the scenario's authored file has records for, or null when it has no such file (the caller says so and renders every dealt card). A file that fails to load throws: it is not "no file".
async function authoredCodes(scenarioId: string, log: Log, nightmare = false): Promise<Set<string> | null> {
  const nightmareRel = nightmare ? nightmareRelOf(scenarioId) : undefined;
  if (nightmare && nightmareRel == null) return new Set();
  const rel = nightmareRel ?? `src/effects/authored/${authoredRelOfScenario(scenarioId)}.ts`;
  const file = path.join(ROOT, rel);
  if (!existsSync(file)) {
    log.warn(`${rel} does not exist: rendering every card the scenario deals (as --all-dealt does)`);
    return null;
  }
  const loaded = (await import(pathToFileURL(file).href)) as { AUTHORED_EFFECTS?: readonly Effect[] };
  if (!loaded.AUTHORED_EFFECTS) throw new Error(`${rel} exports no AUTHORED_EFFECTS`);
  return new Set(loaded.AUTHORED_EFFECTS.map((effect) => effect.cardCode));
}

// The last stage of each scenario's quest deck, on Normal and on Nightmare: defeating one leaves no stage after it, which ends the game as a win (advanceStage in src/rules/quest/quest.ts).
let finalStages: ReadonlySet<string> | undefined;
function finalStageCodes(): ReadonlySet<string> {
  finalStages ??= new Set(loadLedgeredScenarios().flatMap((scenario) => (scenario.nightmare ? (["Normal", "Nightmare"] as const) : (["Normal"] as const)).map((difficulty) => questDeckCodes(scenario, difficulty).at(-1) ?? "")).filter((code) => code !== ""));
  return finalStages;
}

// `piles`: where the scenario deals each code, so a card the piles place says so.
// `nightmare`: the scenario's Nightmare deck cards, printed after the others under their own heading.
// The copies a staging pile places, when that is not one: two numbers where the Setup counts the players ("2 instead if there are 3 or more"). A searched card is left out: it stays in the encounter deck until the Setup finds it.
export function stagingCopies(cards: readonly Placement[]): Map<string, string> {
  const words = (n: number): string => `${n} cop${n === 1 ? "y" : "ies"}`;
  return new Map(cards.flatMap((card): [string, string][] => {
    if (card.pile !== "staging" || card.searched || card.perPlayer != null) return [];
    if (card.byPlayers) return [[card.code, `${words(card.byPlayers.few)}, ${card.byPlayers.many} with ${card.byPlayers.from} or more players`]];
    return card.normal > 1 ? [[card.code, words(card.normal)]] : [];
  }));
}

export function renderCodes(env: RenderEnv, codes: readonly string[], piles: ReadonlyMap<string, string> = new Map(), nightmare: readonly string[] = [], checks = false, perPlayer: ReadonlyMap<string, number> = new Map(), copies: ReadonlyMap<string, string> = new Map()): Rendered {
  const sections: string[] = [];
  // The cards the scenario's piles place with no record (the staging and quest piles), so a Setup line that says "Add X to the staging area" is seen to be done by the piles.
  const placed = [...piles].filter(([, pile]) => pile !== "encounter").map(([code, pile]) => `${pile}: ${code} ${env.byCode.get(code)?.name ?? ""}${perPlayer.has(code) ? ` (${perPlayer.get(code)} per player)` : copies.has(code) ? ` (${copies.get(code)})` : ""}`);
  if (placed.length > 0) sections.push(`Scenario piles that place cards with no record (${placed.join("; ")})`);
  const total = { template: 0, json: 0 };
  const heading = nightmare.length > 0 ? codes.length : -1;
  for (const [at, code] of [...codes, ...nightmare].entries()) {
    if (at === heading) sections.push(NIGHTMARE_HEADING);
    const card = env.byCode.get(code);
    if (!card) continue;
    const rawLines = (["A", "B"] as const).flatMap((side) => (env.ledger.byKey.get(keyOf(code, side))?.lines ?? []).map((line, at) => ({ lineId: lineId(code, side, at + 1), line })));
    const rendered = renderCard(card, segmentsOf(card, env.ledger), EFFECTS, env.inertIds, { nameOf: (named: string) => env.byCode.get(named)?.name, ...(rawLines.length > 0 ? { rawLines } : {}), ...(piles.has(code) ? { pile: piles.get(code) } : {}), ...(perPlayer.has(code) ? { perPlayer: perPlayer.get(code) } : {}), ...(copies.has(code) ? { copies: copies.get(code) } : {}), ...(finalStageCodes().has(code) ? { finalStage: true } : {}), ...(checks ? { checks: true } : {}) });
    total.template += rendered.tally.template;
    total.json += rendered.tally.json;
    const rulings = rulingLines(env.rulings?.get(code) ?? []);
    sections.push(rulings.length > 0 ? `${rendered.text.trimEnd()}\n\n${rulings.join("\n")}` : rendered.text);
  }
  return { text: `${sections.join("\n\n")}\n\n(rendered pieces: ${total.template} by template, ${total.json} as JSON)\n`, tally: total };
}

// A scenario's cards: the ones its authored file has records for (every dealt card with `allDealt`, or when it has no authored file).
export async function renderScenario(env: RenderEnv, scenarioId: string, allDealt: boolean, log: Log, checks = false): Promise<Rendered> {
  const scenario = loadAnyScenario(scenarioId);
  const dealt = [...dealtCodes(loadCampaigns(), [scenario])];
  const owned = allDealt ? null : await authoredCodes(scenario.id, log);
  const deck = nightmareCodes([scenario]);
  const ownedDeck = allDealt ? null : await authoredCodes(scenario.id, log, true);
  const codes = dealt.filter((code) => (owned === null ? !deck.has(code) : owned.has(code) && !deck.has(code))).sort();
  // The setup card is always shown: a card whose lines are all inert still says so (Helm's Deep Nightmare prints no effect).
  const setup = ownedDeck !== null && ownedDeck.size > 0 ? scenario.nightmare?.setupCard : undefined;
  const deckCodes = [...deck].filter((code) => (ownedDeck === null || ownedDeck.has(code) || code === setup) && dealt.includes(code)).sort();
  log.info(`scenario ${scenario.id}: ${codes.length + deckCodes.length} cards`);
  return renderCodes(env, codes, new Map(scenario.cards.map((card) => [card.code, card.pile])), deckCodes, checks, new Map(scenario.cards.flatMap((card) => (card.perPlayer != null ? [[card.code, card.perPlayer] as const] : []))), stagingCopies(scenario.cards));
}
