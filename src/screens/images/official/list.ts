import type { OfficialFile } from "./files";

// Leave this array empty in git. scripts/build/pack-scans.ts replaces it in a release's assets job with the official pictures the site serves (rows only: a build that downloads them bundles none of them).
export const OFFICIAL_FILES: readonly OfficialFile[] = [];
