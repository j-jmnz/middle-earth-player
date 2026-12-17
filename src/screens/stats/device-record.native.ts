// The phone's place for the statistics record (record.ts): the system's secure storage, kept "this device only" so an encrypted device backup never carries it to another phone, with the account record's guard
// against a Keychain item that outlives the app on iOS: a record with no mark of this install (a file in the app's own folder, which an uninstall deletes) is dropped on the first read after a reinstall.
// The web app and the desktop app use device-record.ts, which exports the same name.
import { File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";

import type { RecordPlace } from "./record";

const KEY = "middle-earth-player.stats";
const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const mark = new File(Paths.document, "stats-install.mark");

export const devicePlace: RecordPlace = {
  get: async () => {
    const value = await SecureStore.getItemAsync(KEY, OPTIONS);
    if (value === null || mark.exists) return value;
    await SecureStore.deleteItemAsync(KEY, OPTIONS);
    return null;
  },
  set: async (value) => {
    if (!mark.exists) mark.create();
    await SecureStore.setItemAsync(KEY, value, OPTIONS);
  },
};
