// The phone's SHA-256 (stats/run-hash.ts): Hermes has no `crypto`, so the digest comes from expo-crypto, as the account's does (account/device-io.native.ts). hash.ts is the web's and the desktop's.
import * as Crypto from "expo-crypto";

import type { Sha256 } from "../../../stats/run-hash.ts";

export const sha256: Sha256 | undefined = async (bytes) => new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes as Uint8Array<ArrayBuffer>));
