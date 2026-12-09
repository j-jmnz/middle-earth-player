// The options of every call to the phone's secure storage (token-store.native.ts, device-io.native.ts): the item is kept "this device only", available after the first unlock so the upload that
// runs when the app leaves the foreground can read it, and an encrypted device backup never carries it to another phone.
import * as SecureStore from "expo-secure-store";

export const SECURE_OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
