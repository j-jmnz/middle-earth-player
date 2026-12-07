import type { FanMadeFile } from "./files";

// Leave this array empty in git. scripts/build/pack-scans.ts replaces it in a release's assets job with the fan-made pictures the site holds (rows only: no build bundles a fan-made picture).
export const FAN_MADE_FILES: readonly FanMadeFile[] = [];
