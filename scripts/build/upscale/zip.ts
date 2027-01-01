import { inflateRawSync } from "node:zlib";

// A minimal ZIP reader (stored and deflated entries, no ZIP64), for the upscale model's archive and a player's card scans (scripts/data/sources/spanish-hd.ts): the central directory names each file,
// its method and where its data sits. An archive can come from a stranger, so an entry is unpacked only when asked for and never past the caller's limit, and an encrypted one is refused.

/** An entry is not unpacked past this unless the caller says otherwise: the model's files are the largest read. */
export const ENTRY_LIMIT = 512 * 1024 * 1024;

export type ZipEntry = { name: string; read: () => Uint8Array };

/** The files of a zip by their path inside it (folders left out), each unpacked by its `read`, which throws on an entry over `limit` bytes, an encrypted one and another method. Two entries of one name throw. */
export function zipEntries(zip: Uint8Array, limit: number = ENTRY_LIMIT): ZipEntry[] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let end = zip.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error("not a zip: no end-of-directory record");
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const entries: ZipEntry[] = [];
  const names = new Set<string>();
  for (let index = 0; index < count; index += 1) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error("bad zip central directory");
    const flags = view.getUint16(at + 8, true);
    const method = view.getUint16(at + 10, true);
    const compressed = view.getUint32(at + 20, true);
    const size = view.getUint32(at + 24, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nameLength));
    at += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith("/")) continue;
    if (names.has(name)) throw new Error(`the zip holds two entries named ${name}`);
    names.add(name);
    entries.push({
      name,
      read: () => {
        if (flags & 1) throw new Error(`zip entry ${name} is encrypted: unpack the archive with its password and give the folder`);
        if (size > limit) throw new Error(`zip entry ${name} is ${size} bytes, over the limit of ${limit}`);
        if (method !== 0 && method !== 8) throw new Error(`zip entry ${name} uses method ${method}`);
        const dataAt = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
        const raw = zip.subarray(dataAt, dataAt + compressed);
        // The directory's size is a claim: the limit holds the inflation too.
        const body = method === 0 ? raw : new Uint8Array(inflateRawSync(raw, { maxOutputLength: Math.max(size, 1) }));
        if (body.length !== size) throw new Error(`zip entry ${name} is ${body.length} bytes, not ${size}`);
        return body;
      },
    });
  }
  return entries;
}

/** Every file of a zip, unpacked, by its path. */
export const readZip = (zip: Uint8Array): Map<string, Uint8Array> => new Map(zipEntries(zip).map(({ name, read }) => [name, read()]));
