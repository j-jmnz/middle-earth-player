// What the smoke and its backup file (smoke-backup.ts) agree on, apart from the file so the smoke reads them without loading the app's save code.
import type { FixtureName } from "../../src/campaign/fixtures.ts";

/** The fixture the smoke plays. */
export const FIXTURE: FixtureName = "duo";
/** The id of its save, as the e2e route names it. */
export const SAVE = `save-e2e-${FIXTURE}`;
/** The name of the file the page is given. */
export const BACKUP_NAME = "smoke.backup";
