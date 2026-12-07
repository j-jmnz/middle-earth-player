// What the web app's picture queue is asked to fetch (docs/architecture.md, Web app): the keys a request names that the device lacks, where there is room for them; the kept groups a launch,
// a Pause or a Remove goes on with; and the one way out of Download everything, which the mode's switch (controller.ts) and a Remove (remove.ts) both take.
import { heldKeys } from "./here";
import { bytesOf, missingOf, roomFor } from "../storage/plan";
import { entryKeys, estimate, everythingKeys, permitted, session, state, tell } from "./session";

/** A picture's size where the list gives none (a card scan packed at 1200 px is about this many bytes). */
const USUAL_PICTURE = 250 * 1024;

/** Puts the keys the device lacks in the line, at its front or its back, unless they do not fit. */
export async function fetchKeys(keys: readonly string[], front: boolean): Promise<void> {
  const missing = missingOf(permitted(keys), heldKeys()).filter((key) => session.files.urlOf(key) != null);
  if (missing.length === 0 || !session.runner) return;
  const room = roomFor(bytesOf(missing, session.files.sizeOf, USUAL_PICTURE), await estimate());
  if (!room.fits) {
    state().setRuntime({ noRoom: { needed: room.needed, free: room.free } });
    return;
  }
  if (state().noRoom) state().setRuntime({ noRoom: null });
  session.runner.add(missing.flatMap((key) => (session.files.urlOf(key) ? [{ key, url: session.files.urlOf(key) ?? "" }] : [])), front);
  tell();
}

/** What the settings want goes on: everything under Download everything, else every kept group that is not stopped. */
export function resumeEntries(): void {
  if (state().prefs.mode === "everything") {
    void fetchKeys(everythingKeys(), false);
    return;
  }
  for (const entry of state().prefs.entries) if (entry.on) void fetchKeys(entryKeys(entry), false);
}

/**
 * Download everything was left (the settings already hold another mode): what only it wanted leaves the line, and the kept groups go on. A fetch already begun finishes and its file is kept.
 */
export function leaveEverything(): void {
  if (!session.runner) return;
  session.runner.cancel(new Set(everythingKeys()));
  resumeEntries();
  tell();
}
