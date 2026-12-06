// Where each picture and each large file is, and how big (docs/architecture.md, Web app). The pictures' URLs come from the app's own scan map (the bundled file's URL, as the screens resolve it), their
// sizes from the export's list of large files (`offline-files.json`, scripts/webapp/offline-list.ts); the booklets, the music and what a booklet reads come from that list alone. Pure over its
// arguments, so files.test.ts runs it.
import { isPublisherId } from "../../../catalog/publishers";
import type { OfflineList } from "../../../ui/web/offline-cache";
import type { PackedAsset } from "./packed";

/** A path as the worker's cache keys it (webapp/sw/kinds.ts, keyOf; files.test.ts pins the two to each other): no leading slash, each segment decoded then encoded as encodeURIComponent does. */
export function normalizePath(pathname: string): string | null {
  const parts: string[] = [];
  for (const part of pathname.split("/")) {
    if (part === "") continue;
    try {
      parts.push(encodeURIComponent(decodeURIComponent(part)));
    } catch {
      return null;
    }
  }
  return parts.join("/");
}

/** The key of a large file that is not a card picture: its path. */
export const fileKey = (path: string): string => `file:${path}`;

/** Whether a key is a large file that is no card picture (music, a booklet or a file it reads). */
export const isFileKey = (key: string): boolean => key.startsWith("file:");

export type ExtraFile = { key: string; path: string; size: number; kind: "booklets" | "music" };

export type Files = {
  /** The picture keys, in the map's order: the bundled ones, then the fan-made ones the list names. */
  pictureKeys: readonly string[];
  /** The fan-made pictures no bundle holds, as scan map entries (a URL on the site's own origin, the size the list gives): what `scan-map.canvaskit.ts` adds to the map. Empty while the list names none. */
  fanAssets: Readonly<Record<string, PackedAsset>>;
  /** The booklets, the music and the files a booklet reads. */
  extra: readonly ExtraFile[];
  urlOf(key: string): string | null;
  sizeOf(key: string): number | null;
  /** The key of a cached request's or an image's URL, or null for a URL that is no picture or large file of this build. */
  keyOfUrl(url: string): string | null;
  /** Whether the map has a picture under this key. */
  has(key: string): boolean;
  /**
   * Where the pictures come from, read from one place, the list of files (`origin` on a folder, `campaigns` on the list; pnpm webapp build writes them): the publisher id of a picture key or a
   * campaign, null on an official one. The ids of the publishers the build packs pictures of, and the bytes of each one's pictures.
   */
  originOf(key: string): string | null;
  campaignOrigin(campaignId: string): string | null;
  /** The ids of the fan-made campaigns the build packs pictures of. */
  fanMadeCampaigns: readonly string[];
  publishers: readonly string[];
  publisherBytes(publisher: string): number;
};

/**
 * The picture and file index of this build. `resolve` turns a map entry's module into the picture's URL (Asset.fromModule on the web); `list` is the build's list of large files, null while it is not
 * loaded (the sizes are then unknown and the extra files are none).
 */
export function buildFiles(packed: Readonly<Record<string, PackedAsset>>, resolve: (moduleId: number | { uri: string }) => string | null, list: OfflineList | null, origin: string): Files {
  const paths = new Map<string, string>();
  const keyOfPath = new Map<string, string>();
  const sizes = new Map<string, number>();
  const pathOrigin = new Map<string, string>();
  const fanAssets: Record<string, PackedAsset> = {};
  for (const [key, asset] of Object.entries(packed)) {
    const uri = resolve(asset.moduleId);
    const path = uri ? normalizePath(new URL(uri, origin).pathname) : null;
    if (!path) continue;
    paths.set(key, path);
    keyOfPath.set(path, key);
  }
  const extra: ExtraFile[] = [];
  for (const kind of ["pictures", "music", "booklets"] as const) {
    for (const { folder, files, origin, pictures } of list?.kinds[kind] ?? []) {
      for (const [name, size] of Object.entries(files)) {
        const path = normalizePath(`${folder}${name}`);
        if (!path) continue;
        sizes.set(path, size);
        if (kind === "pictures") {
          if (origin !== undefined && isPublisherId(origin)) pathOrigin.set(path, origin);
          continue;
        }
        const key = fileKey(path);
        paths.set(key, path);
        keyOfPath.set(path, key);
        extra.push({ key, path, size, kind });
      }
      // The pictures of a fan-made folder are in no bundle: each key's entry comes from the list, at a path of its own on this origin, and that path is the picture's one name.
      if (kind === "pictures" && origin !== undefined && isPublisherId(origin)) {
        for (const [key, entry] of Object.entries(pictures ?? {})) {
          const path = Array.isArray(entry) && typeof entry[0] === "string" && entry[0] in files ? normalizePath(`${folder}${entry[0]}`) : null;
          if (!path || !Array.isArray(entry) || typeof entry[1] !== "number" || typeof entry[2] !== "number" || paths.has(key) || keyOfPath.has(path)) continue;
          paths.set(key, path);
          keyOfPath.set(path, key);
          fanAssets[key] = { moduleId: { uri: `/${path}` }, width: entry[1], height: entry[2] };
        }
      }
    }
  }
  const pictureKeys = [...Object.keys(packed).filter((key) => paths.has(key)), ...Object.keys(fanAssets)];
  const originOf = (key: string): string | null => pathOrigin.get(paths.get(key) ?? "") ?? null;
  const bytes = new Map<string, number>();
  for (const key of pictureKeys) {
    const publisher = originOf(key);
    if (publisher !== null) bytes.set(publisher, (bytes.get(publisher) ?? 0) + (sizes.get(paths.get(key) ?? "") ?? 0));
  }
  return {
    pictureKeys,
    fanAssets,
    originOf,
    campaignOrigin: (campaignId) => list?.campaigns?.[campaignId] ?? null,
    fanMadeCampaigns: Object.keys(list?.campaigns ?? {}),
    publishers: [...bytes.keys()],
    publisherBytes: (publisher) => bytes.get(publisher) ?? 0,
    extra,
    urlOf: (key) => (paths.has(key) ? `${origin}/${paths.get(key)}` : null),
    sizeOf: (key) => sizes.get(paths.get(key) ?? "") ?? null,
    keyOfUrl: (url) => {
      let pathname: string;
      try {
        pathname = new URL(url, origin).pathname;
      } catch {
        return null;
      }
      const path = normalizePath(pathname);
      return path === null ? null : (keyOfPath.get(path) ?? null);
    },
    has: (key) => (key in packed && paths.has(key)) || key in fanAssets,
  };
}

/** The list of large files as the page reads it, or null when it is not a list of this version. */
export function parseOfflineList(value: unknown): OfflineList | null {
  if (typeof value !== "object" || value === null) return null;
  const row = value as { version?: unknown; kinds?: unknown; campaigns?: unknown };
  if (row.version !== 1 || typeof row.kinds !== "object" || row.kinds === null) return null;
  const kinds = row.kinds as Record<string, unknown>;
  const folders = (kind: string) => (Array.isArray(kinds[kind]) ? (kinds[kind] as OfflineList["kinds"]["pictures"]) : []);
  const campaigns = typeof row.campaigns === "object" && row.campaigns !== null ? Object.entries(row.campaigns).filter(([, publisher]) => typeof publisher === "string" && isPublisherId(publisher)) : [];
  return { version: 1, kinds: { pictures: folders("pictures"), music: folders("music"), booklets: folders("booklets") }, ...(campaigns.length > 0 ? { campaigns: Object.fromEntries(campaigns) as Record<string, string> } : {}) };
}
