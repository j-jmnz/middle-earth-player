// The fan-made pictures a phone or desktop build can download (docs/architecture.md, Fan-made pictures on the phone and the desktop). A row is one picture's file on the publisher's bucket, named by its
// SHA-256, with the key the screens draw it under (a card's code for side A, `<code>.B` for side B) and its size in pixels. The rows are data, never a picture: no build bundles one
// (scripts/build/pack-origin.ts).
export type FanMadeFile = {
  key: string;
  publisher: string;
  sha256: string;
  /** The file's size in bytes. */
  size: number;
  width: number;
  height: number;
};

/** The one address a fan-made picture is asked at, on the site's permanent origin; desktop/policy.ts permits this form and nothing wider, and policy.test.ts holds the two equal. */
export const FAN_MADE_SITE = "https://ringsplayer.app";
export const FAN_MADE_PATH = "/fan-made/";

const SHA256 = /^[0-9a-f]{64}$/;

export const isSha256 = (value: string): boolean => SHA256.test(value);

/** The address of a picture: the site, `/fan-made/` and its hash. */
export const fanMadeUrl = (sha256: string): string => `${FAN_MADE_SITE}${FAN_MADE_PATH}${sha256}`;
