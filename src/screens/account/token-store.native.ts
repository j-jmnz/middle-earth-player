// The phone's place for the account record (stored.ts): the system's secure storage (iOS Keychain, Android Keystore), outside user.db and so outside every backup. The web app and the
// desktop app use token-store.ts, which exports the same name.
import * as SecureStore from "expo-secure-store";

import { storeOver, type TokenStore } from "./stored";

const KEY = "middle-earth-player.account";

export const deviceTokenStore: TokenStore = storeOver({
  get: () => SecureStore.getItemAsync(KEY),
  set: (value) => SecureStore.setItemAsync(KEY, value),
  remove: () => SecureStore.deleteItemAsync(KEY),
});
