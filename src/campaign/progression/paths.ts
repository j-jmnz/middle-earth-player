// The progression paths the app reads (docs/brief.md, Progression): data/progression.json, parsed once on first use. The file holds the release order; the choices a player makes at the start
// of a progression change the order and the steps, so each set of choices is a path with an id of its own, which the saved progression keeps. An app that does not know an id leaves the
// progression out and keeps its row.
import raw from "../../../data/progression.json";
import { progressionSchema, type ProgressionPath, type ProgressionSource, type ProgressionStep } from "./schema.ts";

/** The choices at the start of a progression that change its path: The Dark of Mirkwood right after the Core Set, and the release steps of the Nightmare decks. */
export type PathChoice = { mirkwoodFirst: boolean; nightmare: boolean };

/** Every set of choices, the one with none first. */
const CHOICES: readonly PathChoice[] = [
  { mirkwoodFirst: false, nightmare: false },
  { mirkwoodFirst: true, nightmare: false },
  { mirkwoodFirst: false, nightmare: true },
  { mirkwoodFirst: true, nightmare: true },
];

// The steps The Dark of Mirkwood moves between (the Core Set's story goes on in it).
const CORE_STEP = "core-set";
const MIRKWOOD_STEP = "the-dark-of-mirkwood";

let parsed: readonly ProgressionSource[] | null = null;
let variants: ReadonlyMap<string, ProgressionPath> | null = null;

const sources = (): readonly ProgressionSource[] => (parsed ??= progressionSchema.parse(raw));

const variantId = (base: string, choice: PathChoice): string => `${base}${choice.mirkwoodFirst ? "-mirkwood" : ""}${choice.nightmare ? "-nightmare" : ""}`;

/** The steps with each Nightmare release before the first official step that came out later, or before the fan-made steps when none did. */
function withNightmares(steps: readonly ProgressionStep[], releases: readonly ProgressionStep[]): ProgressionStep[] {
  const out = [...steps];
  for (const release of releases) {
    const later = out.findIndex((step) => step.origin !== undefined || (step.nightmare !== true && step.released > release.released));
    out.splice(later < 0 ? out.length : later, 0, release);
  }
  return out;
}

/** The steps with The Dark of Mirkwood right after the Core Set. */
function withMirkwoodFirst(steps: readonly ProgressionStep[]): ProgressionStep[] {
  const mirkwood = steps.find((step) => step.id === MIRKWOOD_STEP);
  const rest = steps.filter((step) => step.id !== MIRKWOOD_STEP);
  const core = rest.findIndex((step) => step.id === CORE_STEP);
  if (!mirkwood || core < 0) throw new Error(`data/progression.json has no "${CORE_STEP}" or no "${MIRKWOOD_STEP}" step`);
  return [...rest.slice(0, core + 1), mirkwood, ...rest.slice(core + 1)];
}

function variantOf(source: ProgressionSource, choice: PathChoice): ProgressionPath {
  const { nightmare, steps: plain, ...path } = source;
  // The releases are merged by date first: The Dark of Mirkwood, moved, would else stand before them as the later step.
  const dated = choice.nightmare ? withNightmares(plain, nightmare) : plain;
  return { ...path, id: variantId(source.id, choice), steps: choice.mirkwoodFirst ? withMirkwoodFirst(dated) : [...dated] };
}

const byId = (): ReadonlyMap<string, ProgressionPath> =>
  (variants ??= new Map(sources().flatMap((source) => CHOICES.map((choice) => variantOf(source, choice))).map((path) => [path.id, path])));

/** Every path of the file, in its order: each in its release order, with no choice made. */
export function progressionPaths(): readonly ProgressionPath[] {
  return sources().map((source) => progressionPath(source.id));
}

/** The path with this id, or undefined for an id the file does not hold (a progression saved by a newer build). */
export function findProgressionPath(id: string): ProgressionPath | undefined {
  return byId().get(id);
}

/** The path with this id; an id the file does not hold throws. For code that has made the progression itself: a saved one goes through `findProgressionPath`. */
export function progressionPath(id: string): ProgressionPath {
  const found = findProgressionPath(id);
  if (found === undefined) throw new Error(`data/progression.json has no path "${id}"`);
  return found;
}

/** The path a new progression with these choices follows. */
export function pathFor(choice: PathChoice): ProgressionPath {
  const [source] = sources();
  if (!source) throw new Error("data/progression.json holds no path");
  return progressionPath(variantId(source.id, choice));
}

/** The step that holds a scenario, or undefined for a scenario no step holds (a fan-made or unbuilt one). A Nightmare release of the same quest comes after it in a path. */
export function stepOfScenario(path: ProgressionPath, scenarioId: string): ProgressionStep | undefined {
  return path.steps.find((step) => step.scenarios.includes(scenarioId));
}
