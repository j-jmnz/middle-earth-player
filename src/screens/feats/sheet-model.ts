// What a feat's sheet shows, built from the feat and what the player's games say (docs/design-system-feats.md, A feat's sheet). Pure.
import type { Feat } from "../../campaign/feats/catalogue";
import type { ShareFields } from "../../campaign/feats/share/fields.ts";
import type { Progress } from "../../campaign/feats/judge";
import type { RunKind, RunRecord } from "../../campaign/runs";
import { aheadRows, earnedRows, type SheetRow } from "./words";

export type SheetModel = {
  feat: Feat;
  earned: boolean;
  rows: readonly SheetRow[];
  // A counted feat ahead: how far it is.
  progress?: Progress;
  // The game that earned an earned feat, when History holds it: See this game in History opens it.
  history: { refId: string; kind: RunKind } | null;
  // What an earned feat's Share button shares (share/share-fields.ts); null for a feat ahead, which has no Share button.
  share: ShareFields | null;
};

/** The sheet of an earned feat: the date, the scenario, the decks and the game of the run that earned it. `recorded` says the run is in History (a run not written yet is not). */
export function earnedModel(feat: Feat, at: number, run: RunRecord | null, recorded: boolean, scenario: (id: string) => string, nameOf: (code: string) => string, share: ShareFields | null = null): SheetModel {
  return { feat, earned: true, rows: earnedRows(at, run, run ? scenario(run.scenarioId) : null, nameOf), history: run && recorded ? { refId: run.refId, kind: run.kind } : null, share };
}

/** The sheet of a feat ahead: its progress when it counts, and the four lines. */
export function aheadModel(feat: Feat, progress: Progress | undefined): SheetModel {
  return { feat, earned: false, rows: aheadRows(feat, progress), ...(progress ? { progress } : {}), history: null, share: null };
}
