// The phone's place for the last totals (totals.ts): a file in the app's cache folder, which the system may empty and no backup carries. The web app and the desktop app use totals-place.ts, which exports the same name.
import { File, Paths } from "expo-file-system";

import type { RecordPlace } from "./record";

const file = new File(Paths.cache, "stats-totals.json");

export const totalsPlace: RecordPlace = {
  get: async () => (file.exists ? await file.text() : null),
  set: async (value) => {
    if (!file.exists) file.create();
    file.write(value);
  },
};
