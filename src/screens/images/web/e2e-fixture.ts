// The e2e export's way to show a fan-made group before a build packs one (docs/development.md, Checking a screen in a browser): a page script sets `__PICTURES_FIXTURE__` to a scan map and a list of
// files, and the controller reads them in place of the build's own. Only an export made with the e2e seed (`EXPO_PUBLIC_E2E_SEED`) reads it; in a release build the check is dead code.
import { parseOfflineList } from "./files";
import type { PackedAsset } from "./packed";
import type { OfflineList } from "../../../ui/web/offline-cache";

export type PicturesFixture = { packed: Readonly<Record<string, PackedAsset>>; list: OfflineList };

/** The fixture the page script set, or null (always, outside the e2e export). */
export function picturesFixture(): PicturesFixture | null {
  if (process.env.EXPO_PUBLIC_E2E_SEED !== "1") return null;
  const set = (globalThis as { __PICTURES_FIXTURE__?: { packed?: Record<string, PackedAsset>; list?: unknown } }).__PICTURES_FIXTURE__;
  const list = set ? parseOfflineList(set.list) : null;
  return set?.packed && list ? { packed: set.packed, list } : null;
}
