import type { PreparedFile } from "./files.ts";

// Leave this array empty in git. scripts/build/pack-language.ts replaces it in a release's pack (PACK_LANGUAGE=1) with the Spanish pictures the language bucket's manifest lists, and pnpm assets language with the ones it prepared (rows only: no build bundles a language picture).
export const SPANISH_FILES: readonly PreparedFile[] = [];
