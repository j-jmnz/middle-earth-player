// The pure part of `pnpm webapp fan-made push` (fan-made.ts): which pictures the bucket lacks, and the check that a body is the pinned file. Pure, so fan-made-push.test.ts runs it.
import { sha256 } from "../data/sources/fetch.ts";
import type { FanMadePicture } from "./fan-made-pictures.ts";

/** What to store and what the bucket holds already, in the plan's order. `has` says whether the bucket has an object under a SHA-256 (`null`: not asked, so every picture is listed). */
export function pushPlan(pictures: readonly FanMadePicture[], has: ((sha256: string) => boolean) | null): { store: FanMadePicture[]; present: FanMadePicture[] } {
  const store: FanMadePicture[] = [];
  const present: FanMadePicture[] = [];
  for (const picture of pictures) (has?.(picture.sha256) ? present : store).push(picture);
  return { store, present };
}

/** Throws unless `body` is the pinned file: the bucket's key is its hash, and an object under a hash it does not have would be answered as that picture. */
export function checkedBody(picture: Pick<FanMadePicture, "key" | "sha256" | "file">, body: Uint8Array): void {
  const hash = sha256(body);
  if (hash !== picture.sha256) throw new Error(`${picture.file} (${picture.key}) has sha256 ${hash}, pinned ${picture.sha256}: run pnpm data sync and build again`);
}
