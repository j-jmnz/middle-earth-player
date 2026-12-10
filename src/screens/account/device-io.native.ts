// The phone's real `AccountIo` (device-io.ts has the web app's and the desktop's, which exports `deviceIo` too). The system browser opens the sign-in and the account server returns it through
// the app's link, `middleearthplayer://settings/saves?claim=`, which Expo Router opens on the Saves page. Hermes has no `crypto`, so the random bytes and the SHA-256 come from expo-crypto.
import { reloadAppAsync } from "expo";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { Linking } from "react-native";

import { APP_VERSION } from "../update/offer";
import type { AccountIo } from "./io";
import { openInSystemBrowser } from "./open";
import { securePending } from "./pending";
import { platformFetch } from "./real-io";
import { sessionStore } from "./session";
import { SECURE_OPTIONS } from "./secure-options";
import { deviceTokenStore } from "./token-store";

export function makeDeviceIo(): AccountIo {
  return {
    fetch: platformFetch,
    tokens: deviceTokenStore,
    pending: securePending({ read: (key) => SecureStore.getItemAsync(key, SECURE_OPTIONS), write: (key, value) => SecureStore.setItemAsync(key, value, SECURE_OPTIONS), remove: (key) => SecureStore.deleteItemAsync(key, SECURE_OPTIONS) }),
    session: sessionStore,
    open: openInSystemBrowser((url) => Linking.openURL(url)),
    returnKind: "app",
    random: (length) => Crypto.getRandomBytes(length),
    sha256: async (text) => new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, new TextEncoder().encode(text))),
    now: () => Date.now(),
    client: "phone",
    appVersion: APP_VERSION,
    place: "this device",
    reload: () => void reloadAppAsync("The online save was restored"),
  };
}

let held: AccountIo | null = null;

/** This client's io, made at the first use (the Saves page). */
export function deviceIo(): AccountIo {
  held ??= makeDeviceIo();
  return held;
}
