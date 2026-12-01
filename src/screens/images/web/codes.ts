// The card codes a scenario, a campaign and the next scenarios show (docs/plans/pwa-iphone-ipad.md, Pictures without a search), read from the campaign data the app already bundles. Cached, since a
// campaign's tile asks for them on every render.
import { boxOf, campaignOf, scenarioOf } from "../../data/campaign-data";
import { scenarioCodes } from "./plan";

const scenarioCache = new Map<string, readonly string[]>();

/** The codes a scenario deals or shows; none for an id the app does not know. */
export function scenarioPictureCodes(scenarioId: string): readonly string[] {
  const kept = scenarioCache.get(scenarioId);
  if (kept) return kept;
  const scenario = scenarioOf(scenarioId);
  const codes = scenario ? scenarioCodes(scenario) : [];
  scenarioCache.set(scenarioId, codes);
  return codes;
}

/** The codes of a campaign: every scenario's, or only `only`'s, and the campaign cards of those scenarios. */
export function campaignPictureCodes(campaignId: string, only?: readonly string[]): string[] {
  const campaign = campaignOf(campaignId);
  if (!campaign) return [];
  const ids = only ?? campaign.scenarios;
  const codes = new Set<string>();
  for (const id of ids) for (const code of scenarioPictureCodes(id)) codes.add(code);
  for (const code of Object.entries(campaign.campaignCards).flatMap(([id, card]) => (ids.includes(id) ? [card] : []))) codes.add(code);
  return [...codes];
}

/** The campaign (or cycle) a scenario is played in, by its box: the one whose group holds its pictures. Null for a scenario in no box. */
export function campaignOfBriefing(scenarioId: string): string | null {
  return boxOf(scenarioId)?.campaignId ?? null;
}

/** The scenario that follows `scenarioId` in its box, or null at the end or outside a box. */
export function nextScenario(scenarioId: string): string | null {
  const box = boxOf(scenarioId);
  if (!box) return null;
  return box.scenarios[box.scenarios.indexOf(scenarioId) + 1] ?? null;
}
