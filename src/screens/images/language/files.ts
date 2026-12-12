// The Italian card pictures: the community's own bucket and the shape of a row of the generated list (it.ts, written by pnpm data build from data/raw/italian/files.json).
export const ITALIAN_BUCKET = "https://il-signore-degli-anelli-lcg.s3.eu-north-1.amazonaws.com";

/** One picture the bucket held when it was last synced. `key` is `<code>` for side A and `<code>.B` for side B; `path` is the object's key on the bucket. */
export type ItalianFile = { key: string; path: string; sha256: string; size: number; width: number; height: number };
