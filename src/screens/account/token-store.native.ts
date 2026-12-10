// The phone's place for the account record (stored.ts): the system's secure storage (iOS Keychain, Android Keystore), outside user.db and so outside every backup. The web app and the
// desktop app use token-store.ts, which exports the same name. The item is kept "this device only" (after the first unlock, so the upload that runs when the app leaves the foreground can read
// it), so an encrypted device backup never carries it to another phone. A Keychain item outlives the app on iOS, so a record with no install mark (a file in the app's own folder, which an
// uninstall deletes) is dropped on the first read after a reinstall (guardedByInstall).
import { File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";

import { SECURE_OPTIONS } from "./secure-options";
import { guardedByInstall, storeOver, type TokenStore } from "./stored";

const KEY = "middle-earth-player.account";

const mark = new File(Paths.document, "account-install.mark");

export const deviceTokenStore: TokenStore = storeOver(
  guardedByInstall(
    {
      get: () => SecureStore.getItemAsync(KEY, SECURE_OPTIONS),
      set: (value) => SecureStore.setItemAsync(KEY, value, SECURE_OPTIONS),
      remove: () => SecureStore.deleteItemAsync(KEY, SECURE_OPTIONS),
    },
    {
      has: async () => mark.exists,
      put: async () => {
        if (!mark.exists) mark.create();
      },
    },
  ),
);
