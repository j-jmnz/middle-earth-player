// The official pictures a phone or desktop build downloads (docs/architecture.md, Official pictures on the phone and the desktop). A row is one packed picture the site serves as a static file of its own
// build: the key the screens draw it under (a card's code for side A, `<code>.B` for side B, `<code>.scene` for a scenario's scene), the file's name on the site, its SHA-256, its size and its pixels.
// The device keeps the file under its SHA-256, so an update fetches only a picture whose bytes changed. The rows are data, never a picture: a build with rows bundles none of those pictures
// (scripts/build/pack-official.ts).
import type { FanMadeFile } from "../fan-made/files";

/** The one group the queue runs: every official picture (the queue's `publisher`, images/fan-made/run.ts). */
export const OFFICIAL = "official";

export type OfficialFile = Omit<FanMadeFile, "publisher"> & {
  /** The file's name on the site: `<key>.<md5>.<jpg|png>`. */
  name: string;
};

/** The one address an official picture is asked at, on the site's permanent origin; desktop/policy.ts permits this form and nothing wider, and policy.test.ts holds the two equal. */
export const OFFICIAL_SITE = "https://ringsplayer.app";
export const OFFICIAL_PATH = "/assets/assets/scans/";

const NAME = /^[0-9A-Za-z][0-9A-Za-z._-]*\.[0-9a-f]{32}\.(?:jpg|png)$/;

/** Whether a string is a picture's file name on the site: no slash, no `..` segment, an MD5 before the extension. */
export const isPictureName = (value: string): boolean => NAME.test(value);

/** The address of a picture: the site, the pictures' folder and its name. */
export const officialUrl = (name: string): string => `${OFFICIAL_SITE}${OFFICIAL_PATH}${name}`;

/** The rows as the queue reads them: each with the one group as its publisher. */
export const queueFiles = (files: readonly OfficialFile[]): FanMadeFile[] => files.map((file) => ({ key: file.key, publisher: OFFICIAL, sha256: file.sha256, size: file.size, width: file.width, height: file.height }));

/** The site name of each hash (two keys with the same bytes share one). */
export const namesOf = (files: readonly OfficialFile[]): Map<string, string> => new Map(files.map((file) => [file.sha256, file.name]));
