import type { FanMadeFile } from "./files";

// Leave this array empty in git. scripts/build/pack-scans.ts replaces it in a release's assets job with the fan-made pictures the site holds (rows only: a full build bundles them and keeps this empty, scripts/build/pack-full.ts).
export const FAN_MADE_FILES: readonly FanMadeFile[] = [];
