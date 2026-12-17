// What the app says about its own version when a table or a setting asks (docs/architecture.md, Updates for installed apps; docs/plans/online-multiplayer.md, 5): one pure
// function over the versions, so the sheets, the table's line and Settings only draw its answer. The three numbers are the ones a table compares (docs/architecture.md, Online
// session): the engine's version (`ENGINE_VERSION`), the protocol's (`PROTOCOL_VERSION`) and what an update brings.

/** What a build plays: the engine and the room protocol it was made with. */
export type Build = { engine: number; protocol: number };

/** The least a table needs. A part it does not name needs nothing. */
export type Minimum = { engine?: number; protocol?: number };

/** An update found for this app: what it plays once installed (null when its manifest does not say), and whether it has been downloaded and waits for the player's tap. */
export type FoundUpdate = { engine: number | null; protocol: number | null; ready: boolean };

export type UpdateInputs = {
  running: Build;
  /** The table's or the server's least version, or null when nothing asks. */
  minimum: Minimum | null;
  /** The update the installer found, or null when none was found (or none was looked for yet). */
  update: FoundUpdate | null;
  /** Whether the installer asked its source (the update server, the service worker): a null `update` after it asked means there is none for this build. */
  asked: boolean;
  /** Whether this build can install an update without a new install: a service worker, an over-the-air runtime that the server serves, the desktop's update folder. */
  inApp: boolean;
};

export type AppUpdateState =
  /** Nothing asks for an update and none waits. */
  | { kind: "current" }
  /** A downloaded update waits for the player's tap; no table needs it. */
  | { kind: "update-ready" }
  /** A table needs a newer version and this build can take one: `ready` says whether it is downloaded already. */
  | { kind: "update-needed"; ready: boolean }
  /** A table needs a newer version and this build cannot take it in the app: a new install is the way. */
  | { kind: "update-needed-here-not-available" };

/** Whether the table's minimum is above what this build plays. */
export function needsNewer(running: Build, minimum: Minimum | null): boolean {
  if (minimum === null) return false;
  return (minimum.engine !== undefined && minimum.engine > running.engine) || (minimum.protocol !== undefined && minimum.protocol > running.protocol);
}

// A found update reaches the minimum when each number it names is at least the minimum's; a number it does not name is taken to reach it, since the source built it for the release in force.
function reaches(update: FoundUpdate, minimum: Minimum): boolean {
  const engine = update.engine === null || minimum.engine === undefined || update.engine >= minimum.engine;
  const protocol = update.protocol === null || minimum.protocol === undefined || update.protocol >= minimum.protocol;
  return engine && protocol;
}

export function updateState(input: UpdateInputs): AppUpdateState {
  const { running, minimum, update, asked, inApp } = input;
  if (needsNewer(running, minimum) && minimum !== null) {
    if (!inApp) return { kind: "update-needed-here-not-available" };
    if (update === null) return asked ? { kind: "update-needed-here-not-available" } : { kind: "update-needed", ready: false };
    return reaches(update, minimum) ? { kind: "update-needed", ready: update.ready } : { kind: "update-needed-here-not-available" };
  }
  return update?.ready === true ? { kind: "update-ready" } : { kind: "current" };
}
