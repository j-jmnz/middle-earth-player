// The player's own music for a scenario (docs/design-system-table.md, Sound; user request, 2026-12-26): one piece for its table while it is
// calm and one for its fights, each chosen alone, in place of the scenario's standard loop. An own piece plays also while Music source is My playlist;
// a slot with none follows Music source. Kept in the settings (table-settings.ts, scenarioMusic).
import { isMusicLoop, tableMusic, type MusicLoop } from "./music-map.ts";

export const MUSIC_SLOTS = ["calm", "fight"] as const;
export type MusicSlot = (typeof MUSIC_SLOTS)[number];

export type OwnMusic = Readonly<Partial<Record<MusicSlot, MusicLoop>>>;
export type ScenarioMusic = Readonly<Record<string, OwnMusic>>;

/** A scenario's standard piece for a slot. */
export function standardMusic(scenarioId: string, slot: MusicSlot): MusicLoop {
  return tableMusic(scenarioId, slot === "fight");
}

/** The choices with one slot of a scenario set, or cleared with null. A scenario with no choice left is not kept. */
export function chooseMusic(choices: ScenarioMusic, scenarioId: string, slot: MusicSlot, loop: MusicLoop | null): ScenarioMusic {
  const { [slot]: _, ...other } = choices[scenarioId] ?? {};
  const own: OwnMusic = loop == null ? other : { ...other, [slot]: loop };
  if (Object.keys(own).length > 0) return { ...choices, [scenarioId]: own };
  return resetMusic(choices, scenarioId);
}

/** The choices without a scenario's. */
export function resetMusic(choices: ScenarioMusic, scenarioId: string): ScenarioMusic {
  return Object.fromEntries(Object.entries(choices).filter(([id]) => id !== scenarioId));
}

/** The choices read back from storage: a slot that names no piece is dropped, and a scenario with none left. */
export function parseScenarioMusic(raw: unknown): ScenarioMusic {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) return {};
  const choices: Record<string, OwnMusic> = {};
  for (const [id, value] of Object.entries(raw)) {
    if (value == null || typeof value !== "object") continue;
    const own: Partial<Record<MusicSlot, MusicLoop>> = {};
    for (const slot of MUSIC_SLOTS) {
      const loop = (value as Record<string, unknown>)[slot];
      if (typeof loop === "string" && isMusicLoop(loop)) own[slot] = loop;
    }
    if (Object.keys(own).length > 0) choices[id] = own;
  }
  return choices;
}
