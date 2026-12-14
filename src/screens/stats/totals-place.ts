// The web app's and the desktop app's place for the last totals (totals.ts): the origin's localStorage, in a key of its own beside the statistics record's. The document is public figures, so a backup that carried it
// would carry nothing about the player. The phone's place is totals-place.native.ts. The same name is exported by both.
import { storagePlace } from "./device-record";
import type { RecordPlace } from "./record";

export const totalsPlace: RecordPlace = storagePlace(() => (typeof localStorage === "undefined" ? null : localStorage), "middle-earth-player.stats-totals");
