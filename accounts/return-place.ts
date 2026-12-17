// Where a sign-in returns to (docs/architecture.md, Accounts, Sign-in): a place from a fixed list of shapes, so an invite link survives the sign-in. The address is built here from the parts that passed their
// pattern; a raw value from a request is never part of it, so there is no open redirect. A value that fits no shape is no place, and the sign-in returns to the Saves page as it always did.
import { SCENARIO_IDS } from "./share-ids.generated.ts";
import { ROOM_CODE } from "./room-code.ts";

/** The canonical text of a place, sealed into the state: `briefing:<scenario id>`, `room:<room code>` or `lobby` (the public tables). The Saves page is no place (null). */
export type Place = string;

const BRIEFING = /^briefing:([a-z0-9-]{1,64})$/;
const ROOM = /^room:([A-Za-z0-9_-]+)$/;

/** The place a request names, rebuilt from its validated parts, or null for the Saves page (no value, `saves`, or anything that fits no shape). */
export function readPlace(value: unknown): Place | null {
  if (typeof value !== "string" || value.length > 100) return null;
  if (value === "lobby") return "lobby";
  const scenario = BRIEFING.exec(value)?.[1];
  if (scenario !== undefined) return SCENARIO_IDS.has(scenario) ? `briefing:${scenario}` : null;
  const room = ROOM.exec(value)?.[1];
  return room !== undefined && ROOM_CODE.test(room) ? `room:${room}` : null;
}

/** The route of a place in the app, with no leading slash: the web app puts its origin and a slash before it, the phone `middleearthplayer://`. A place that does not read back is the Saves page. */
export function placeRoute(place: Place | null): string {
  const checked = place === null ? null : readPlace(place);
  if (checked === null) return "settings/saves";
  if (checked === "lobby") return "online/public";
  const [kind, id] = [checked.slice(0, checked.indexOf(":")), checked.slice(checked.indexOf(":") + 1)];
  return kind === "briefing" ? `standalone/briefing/${id}` : `online/${id}`;
}
