// A stand-in for the Italian pictures' bucket (src/screens/images/language/files.ts, `ITALIAN_BUCKET`), for `pnpm webapp smoke`: a few small JPEGs with their SHA-256, as the rows of the page's list, and the answer the bucket gives
// for each address. The real bucket answers CORS for the site's origin only and 403 for a file it lacks; the stand-in does the same for the origin the smoke serves, so the page's CORS-mode fetch and the site's COEP `require-corp`
// are checked over the real header rules. The smoke routes the bucket's address to `answerFor` (no second server) and gives the rows to the page (`__ITALIAN_FILES__`, src/screens/images/language/source.ts).
import { createHash } from "node:crypto";

import sharp from "sharp";

import { ITALIAN_BUCKET, type ItalianFile } from "../../src/screens/images/language/files.ts";

export type StandIn = { files: ItalianFile[]; refused: ItalianFile; held: ItalianFile[]; answerFor: (url: string, origin: string) => { status: number; headers: Record<string, string>; body: Buffer } };

const SIZE = { width: 32, height: 44 };
const COLOURS = ["#c33", "#3a3", "#33c"] as const;

/** Three pictures: the first two are on the bucket, the third is a file it lacks (403, as S3 answers for an object it will not list). */
export async function standInItalian(): Promise<StandIn> {
  const bodies = new Map<string, Buffer>();
  const files: ItalianFile[] = [];
  for (const [at, colour] of COLOURS.entries()) {
    const key = `0100${at + 1}`;
    const body = await sharp({ create: { ...SIZE, channels: 3, background: colour } }).jpeg().toBuffer();
    const file: ItalianFile = { key, path: `01/${key}.jpg`, sha256: createHash("sha256").update(body).digest("hex"), size: body.length, ...SIZE };
    bodies.set(`${ITALIAN_BUCKET}/${file.path}`, body);
    files.push(file);
  }
  const refused = files[2] as ItalianFile;
  bodies.delete(`${ITALIAN_BUCKET}/${refused.path}`);
  return {
    files,
    refused,
    held: files.slice(0, 2),
    answerFor(url, origin) {
      const body = bodies.get(url);
      // The bucket answers CORS for the site's origin and no other, with or without the file.
      const cors = { "access-control-allow-origin": origin, vary: "Origin" };
      return body ? { status: 200, headers: { ...cors, "content-type": "image/jpeg" }, body } : { status: 403, headers: { ...cors, "content-type": "application/xml" }, body: Buffer.from("<Error><Code>AccessDenied</Code></Error>") };
    },
  };
}
