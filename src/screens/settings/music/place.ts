// Where the player is under the Sound page (docs/design-system.md, The music pages): one of its two lists, or one scenario's music, which the scenarios' list opens.
import type { Href } from "expo-router";

import { isPlayable } from "../../../campaign/playable";
import type { MusicPage } from "../../../play/chrome/setting-row";
import type { Words } from "../../../ui/words";
import { scenarioName } from "../../data/campaign-data";

export type MusicPlace = MusicPage | `scenario:${string}`;

const SCENARIO = "scenario:";

export const scenarioPlace = (scenarioId: string): MusicPlace => `${SCENARIO}${scenarioId}`;

/** The scenario whose music the place is, or null for a list. */
export function scenarioAt(place: MusicPlace): string | null {
  return place.startsWith(SCENARIO) ? place.slice(SCENARIO.length) : null;
}

/** The place Back goes to; null is the Sound page. */
export function placeAbove(place: MusicPlace): MusicPlace | null {
  return scenarioAt(place) == null ? null : "scenarios";
}

export function placeTitle(place: MusicPlace, w: Words): string {
  const scenario = scenarioAt(place);
  if (scenario != null) return scenarioName(scenario);
  return place === "playlist" ? w.musicSourcePlaylist : w.setTitleScenarioMusic;
}

export function placeHref(place: MusicPlace): Href {
  const scenario = scenarioAt(place);
  if (scenario != null) return { pathname: "/settings/music/scenarios/[scenario]", params: { scenario } };
  return { pathname: "/settings/music/[list]", params: { list: place } };
}

/** The place a list's link names, or undefined for a name that is no list. */
export function listPlace(list: string | undefined): MusicPlace | undefined {
  return list === "playlist" || list === "scenarios" ? list : undefined;
}

/** The place a scenario's link names: the list for one the app cannot deal. */
export function linkedScenario(scenarioId: string | undefined): MusicPlace {
  return scenarioId != null && isPlayable(scenarioId) ? scenarioPlace(scenarioId) : "scenarios";
}
