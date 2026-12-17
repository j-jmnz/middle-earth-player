// The SHA-256 of a report's random run key (stats/run-hash.ts). The web app, the desktop app and Node have `crypto.subtle`, which the shared function uses when it is given no digest; the phone's is hash.native.ts.
import type { Sha256 } from "../../../stats/run-hash.ts";

export const sha256: Sha256 | undefined = undefined;
