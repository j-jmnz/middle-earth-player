// What the screens say of fan-made content and when they offer it (docs/brief.md, Fan-made content; docs/plans/fan-made-content.md, 4. Screens). Pure, so the words are tested without a screen.
import { FAN_MADE_PUBLISHERS, isPublisherId } from "../../catalog/publishers";
import { wordsNow, type Words } from "../../ui/words";
import { webAppBuild } from "../nav/webapp";
import { fanMadeDownloads } from "../images/fan-made/available";

/**
 * Whether the screens offer fan-made content at all: the web app, and the phone and the desktop app once their build lists fan-made pictures to download (images/fan-made/available.ts, docs/architecture.md, Fan-made
 * pictures on the phone and the desktop). A build with none stays on the Official side, with none of the Source controls.
 */
export function fanMadeShown(): boolean {
  return webAppBuild() || fanMadeDownloads();
}

/** Which side of the Scenarios, Campaigns and Collection tabs a list shows (docs/brief.md, Fan-made content). */
export type Source = "Official" | "Fan-made";

export const SOURCES: readonly Source[] = ["Official", "Fan-made"];

/** The mark on a fan-made card, box or scenario, and the name of the Source's second side. */
export const FAN_MADE = "Fan-made";

/** The one line under a publisher's name on the Collection tab (the Collection's words move to the table in its own area; `notOfficialLine` is the same line). */
export const NOT_OFFICIAL_LINE = "Made by fans. Not an official product.";

/** No publisher: the one empty set every reader of the publishers with a set on shares, so a subscriber sees no change from one empty set to another. */
export const NO_PUBLISHERS: ReadonlySet<string> = new Set();

/** What a card of a fan-made set that is off in the Collection says in place of "Not owned". */
export const SET_OFF = "Set off";

/** The deck builder's pool when every fan-made set is off and its Source is Fan-made. */
export const NO_SET_ON_LINE = "No fan-made set is on in the Collection.";

/** What a fan-made card says of its rulings. */
export const RULINGS_LINE = "Rulings come from the publisher's own errata and FAQ.";

/** A publisher's name, or its id for one this build does not declare. */
export function publisherName(id: string): string {
  return isPublisherId(id) ? FAN_MADE_PUBLISHERS[id].name : id;
}

/** A publisher's short name ("ALeP"), the title of its fold on the Scenarios tab; its id for one this build does not declare. */
export function publisherShortName(id: string): string {
  return isPublisherId(id) ? FAN_MADE_PUBLISHERS[id].shortName : id;
}

/** The first line inside a source's fold on the Scenarios tab: "A Long-extended Party. Made by fans. Not an official product." */
export function sourceLine(id: string, w: Words = wordsNow()): string {
  return `${publisherName(id)}. ${w.notOfficialLine}`;
}

/** A set's name as the screens say it: the pack's name without its publisher's short prefix ("ALeP - Children of Eorl" is "Children of Eorl"). */
export function setName(packName: string): string {
  return packName.replace(/^[A-Za-z]{2,6} - /, "");
}

/** "Children of Eorl · version 2026-12-06": the set a fan-made card is printed in and the version of the publisher's release it was read from. */
export function setLine(packName: string, version: string | null | undefined): string {
  return version ? `${setName(packName)} · version ${version}` : setName(packName);
}

/** The publisher and the version, for a briefing: "A Long-extended Party · version 2026-12-06". */
export function releaseLine(publisher: string, version: string | null | undefined): string {
  return version ? `${publisherName(publisher)} · version ${version}` : publisherName(publisher);
}

/** A list of names as a sentence reads it: "A", "A and B", "A, B and C". */
export function namesWords(names: readonly string[], and = "and"): string {
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} ${and} ${names[names.length - 1]}`;
}
