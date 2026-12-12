// Every area's Italian words, typed against the English table: a key missing from an area file fails typecheck there, one missing from this spread fails here.
import type { en } from "../en/index.ts";
import type { WordsOf } from "../types.ts";
import { settings } from "./settings.ts";

export const AREAS = { settings } as const;
export const it: WordsOf<typeof en> = { ...settings };
