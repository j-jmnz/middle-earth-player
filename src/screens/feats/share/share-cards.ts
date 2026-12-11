// What a game card and a family card say, built from the app's own records (docs/architecture.md, Earned feats). Pure but for `runGameCard`, which reads the feats a game earned and the names on the card from the stores
// when the player taps Share, never in a render. A game of a run shows the feats that run earned; a family shows its own count of feats and no total across families (docs/brief.md, Feats).
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { FEAT_BY_ID, FEATS, type Feat, type Tier } from "../../../campaign/feats/catalogue.ts";
import type { FamilyFields, GameFields } from "../../../campaign/feats/share/card-fields.ts";
import type { ShareName } from "../../../campaign/feats/share/fields.ts";
import { runEnded, type RunRecord } from "../../../campaign/runs.ts";
import { featsOfRun } from "../../data/feat-store";
import { TIER_SECTIONS, TIER_WORDS } from "../words.ts";
import { dayOf, shareGame } from "./share-fields";
import { heroNames, scenarioShareName } from "./share-names";

/** The game card of a run. `feats` are the feats the game earned, in the order earned. `now` dates a run that has no end time. */
export function gameFields(run: RunRecord, feats: readonly Feat[], scenario: ShareName, hero: (code: string) => ShareName, now: number): GameFields {
  return {
    kind: "game",
    outcome: runEnded(run) ? "ended" : run.result,
    game: shareGame(run, scenario, hero),
    score: run.result === "won" ? run.score : null,
    feats: feats.map((feat) => ({ badge: feat.id, name: feat.name })),
    endedOn: dayOf(run.endedAt ?? now),
  };
}

/** The game card of a run, read from the stores. `fresh` are the ids of feats the game earned that are not written yet (a result that is not left): they follow the written ones. */
export function runGameCard<TCat, TUser>(catalog: BaseSQLiteDatabase<"sync", TCat>, user: BaseSQLiteDatabase<"sync", TUser>, run: RunRecord, fresh: readonly string[], now: number): GameFields {
  const ids = [...new Set([...featsOfRun(user, run.id), ...fresh])];
  const feats = ids.flatMap((id) => FEAT_BY_ID.get(id) ?? []);
  return gameFields(run, feats, scenarioShareName(run.scenarioId), heroNames(catalog, run.heroes.flat()), now);
}

/** The family card of one family: every feat of it in the catalogue's order, each with whether the player holds it. `earnedAt` holds the feats earned. */
export function familyFields(tier: Tier, earnedAt: ReadonlyMap<string, number>, now: number): FamilyFields {
  return {
    kind: "family",
    label: TIER_WORDS[tier],
    subtitle: TIER_SECTIONS[tier],
    feats: FEATS.filter((feat) => feat.tier === tier).map((feat) => ({ badge: feat.id, name: feat.name, earned: earnedAt.has(feat.id) })),
    madeOn: dayOf(now),
  };
}
