// Rules: docs/architecture.md (Engine). A 64-bit hash of the whole stored state (`storedState`, `src/rules/engine/state-version.ts`),
// so two devices that reduce the same log can tell whether they hold the same table. Unlike `tableDigest` (digest.ts, a curated 32-bit view made to stay the same
// across engine versions) it reads every field: the order of each deck and hand, the seed cursor, the modifiers and the flags. It is for two builds of one engine
// version, so a new state field changes it. The state is written in one canonical form (object keys in code-unit order, arrays in their own order, an absent field
// and an undefined one alike) and hashed by two 32-bit lanes with no crypto API, which Hermes lacks. Pure and synchronous.
import type { ScenarioState } from "../core/state.ts";
import { storedState } from "./state-version.ts";

type Lane = { a: number; b: number };

function feed(lane: Lane, text: string): void {
  let { a, b } = lane;
  for (let at = 0; at < text.length; at += 1) {
    const unit = text.charCodeAt(at);
    a = Math.imul(a ^ unit, 16777619) >>> 0;
    b = Math.imul(b ^ unit, 0x85ebca6b) >>> 0;
    b = (b ^ (b >>> 13)) >>> 0;
  }
  lane.a = a;
  lane.b = b;
}

// Strings are quoted by their length first, so no two different values write the same text.
function write(lane: Lane, value: unknown): void {
  if (value === null || value === undefined) feed(lane, "n");
  else if (typeof value === "number" || typeof value === "boolean") feed(lane, `${typeof value === "number" ? "d" : "b"}${String(value)};`);
  else if (typeof value === "string") feed(lane, `s${value.length}:${value}`);
  else if (Array.isArray(value)) {
    feed(lane, `[${value.length}:`);
    for (const item of value) write(lane, item);
    feed(lane, "]");
  } else {
    const record = value as Readonly<Record<string, unknown>>;
    const keys = Object.keys(record).filter((key) => record[key] !== undefined).sort();
    feed(lane, `{${keys.length}:`);
    for (const key of keys) {
      feed(lane, `k${key.length}:${key}`);
      write(lane, record[key]);
    }
    feed(lane, "}");
  }
}

function finish(hash: number): string {
  let next = hash ^ (hash >>> 16);
  next = Math.imul(next, 0x7feb352d) >>> 0;
  next ^= next >>> 15;
  next = Math.imul(next, 0x846ca68b) >>> 0;
  next ^= next >>> 16;
  return (next >>> 0).toString(16).padStart(8, "0");
}

function digestOf(value: unknown): string {
  const lane: Lane = { a: 2166136261, b: 0x9e3779b9 };
  write(lane, value);
  return finish(lane.a) + finish(lane.b);
}

/** The online digest of a table: 16 hex digits (64 bits) over the whole stored state, `undo` left out. */
export function onlineDigest(state: ScenarioState): string {
  return digestOf(storedState(state));
}

/** The same 64-bit hash of any plain value (the cross-engine check hashes the intents the engine offers with it). */
export const valueDigest: (value: unknown) => string = digestOf;
