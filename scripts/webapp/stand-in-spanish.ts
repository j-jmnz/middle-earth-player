// A stand-in for the site's Spanish pictures (webapp/language.ts, `/pictures/es/<sha256>`), for `pnpm webapp smoke`: a few small JPEGs with their SHA-256, as the rows of the page's list (`__LANGUAGE_FILES__`,
// src/screens/images/language/source.ts), and the answer the Worker gives for each address: a JPEG for a picture it holds, 404 for one it lacks. The smoke routes the page's own origin at that path to `answerFor`
// (no second server), as stand-in-italian.ts does for the owner's bucket. The page asks its own origin, so no CORS header is needed.
import { createHash } from "node:crypto";

import sharp from "sharp";

import type { PreparedFile } from "../../src/screens/images/language/files.ts";

export type StandIn = { files: PreparedFile[]; refused: PreparedFile; held: PreparedFile[]; answerFor: (pathname: string) => { status: number; headers: Record<string, string>; body: Buffer } };

const SIZE = { width: 32, height: 44 };
const COLOURS = ["#c93", "#3a9", "#93c"] as const;

/** Three pictures: the first two are on the site, the third is a file it lacks (404). */
export async function standInSpanish(): Promise<StandIn> {
  const bodies = new Map<string, Buffer>();
  const files: PreparedFile[] = [];
  for (const [at, colour] of COLOURS.entries()) {
    const body = await sharp({ create: { ...SIZE, channels: 3, background: colour } }).jpeg().toBuffer();
    const file: PreparedFile = { key: `0100${at + 1}`, sha256: createHash("sha256").update(body).digest("hex"), size: body.length, ...SIZE };
    bodies.set(`/pictures/es/${file.sha256}`, body);
    files.push(file);
  }
  const refused = files[2] as PreparedFile;
  bodies.delete(`/pictures/es/${refused.sha256}`);
  return {
    files,
    refused,
    held: files.slice(0, 2),
    answerFor(pathname) {
      const body = bodies.get(pathname);
      return body ? { status: 200, headers: { "content-type": "image/jpeg" }, body } : { status: 404, headers: { "content-type": "text/plain" }, body: Buffer.from("Not found") };
    },
  };
}
