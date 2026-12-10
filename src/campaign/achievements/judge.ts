// Rules: emce.achievement-list, emce.achievements-campaign-only, dcce.achievement-list, dcce.achievements-campaign-only (data/rules/entries.json). The judge of the printed achievements
// (docs/plans/achievements-and-feats.md, The printed achievement lists): a pure function from the runs, the saves and a hero reader to the achievements those earn. A `run` reading is earned by the
// first run that passes it; a `campaign` reading is earned once for each save that passes it, by the save's last run. A line the app cannot decide (`hand`) is never earned here: the player ticks it.
// The stored row of an achievement is a row of `feats` whose id is `printedKey` (feat-store.ts). Reads no date or time. Pure.
import type { CampaignSave } from "../feats/judge.ts";
import type { HeroReader } from "../feats/run-checks.ts";
import type { RunRecord } from "../runs.ts";
import { ACHIEVEMENTS } from "./catalogue.ts";
import { READINGS } from "./readings.ts";

/** The prefix of a printed achievement's row in `feats`; no feat's id starts with it. */
export const PRINTED_PREFIX = "printed:";

/** The row id of a printed achievement: the achievement alone, or, for a campaign test, the achievement in one save. */
export const printedKey = (id: string, saveId: string | null = null): string => `${PRINTED_PREFIX}${id}${saveId == null ? "" : `@${saveId}`}`;

/** The achievement a row id names, without the save; null for an id that is not a printed one. */
export function printedIdOf(key: string): string | null {
  if (!key.startsWith(PRINTED_PREFIX)) return null;
  const rest = key.slice(PRINTED_PREFIX.length);
  const at = rest.indexOf("@");
  return at === -1 ? rest : rest.slice(0, at);
}

/** One printed achievement the runs and saves earn: its id, the run that earned it and, for a campaign test, the save. */
export type PrintedEarned = { id: string; key: string; runId: string | null; saveId: string | null };

export type PrintedInput = { runs: readonly RunRecord[]; saves: readonly CampaignSave[]; hero: HeroReader };

/** The achievements earned, in the printed order (a campaign test once for each save that passes it). */
export function judgePrinted({ runs, saves, hero }: PrintedInput): PrintedEarned[] {
  const earned: PrintedEarned[] = [];
  for (const achievement of ACHIEVEMENTS) {
    const reading = READINGS[achievement.id];
    if (reading?.kind === "run") {
      const run = runs.find((one) => reading.test(one, hero));
      if (run) earned.push({ id: achievement.id, key: printedKey(achievement.id), runId: run.id, saveId: null });
    } else if (reading?.kind === "campaign") {
      const list = achievement.list;
      for (const save of saves) {
        // A save plays the campaign of the booklet that prints the line.
        if (save.campaignId !== (list === "emce" ? "ered-mithrin" : "dream-chaser")) continue;
        const own = runs.filter((one) => one.kind === "campaign" && one.refId === save.saveId);
        if (reading.test({ save, runs: own, hero })) earned.push({ id: achievement.id, key: printedKey(achievement.id, save.saveId), runId: own.at(-1)?.id ?? null, saveId: save.saveId });
      }
    }
  }
  return earned;
}
