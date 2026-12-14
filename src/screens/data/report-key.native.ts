// The phone's report key (report-key.ts): Hermes has no `crypto`, so the random bytes come from expo-crypto.
import * as Crypto from "expo-crypto";

import { hex } from "../../../stats/run-hash.ts";

export function newReportKey(): string {
  return hex(Crypto.getRandomBytes(16));
}
