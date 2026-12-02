// A stand-in for the site's R2 bucket (webapp/big-files.ts), over the export's own files, so `pnpm webapp smoke` and the tests answer a file over the asset limit through the real
// Worker. An object is keyed by the SHA-256 of its bytes, as `pnpm webapp deploy` stores it: a list whose hash is wrong finds no object, as the deployed bucket would not.
import { createHash } from "node:crypto";

import { type BigBucket, type BigFile, type BigFileList } from "../../webapp/big-files.ts";

/** `read` gives a file's bytes by its path in the export, or null; `list` is the export's list of big files. Each file is hashed once, when it is first asked for. */
export function standInBucket(read: (file: string) => Uint8Array | null, list: BigFileList): BigBucket {
  const keys = new Map<string, string>();
  const keyOfFile = (file: BigFile): string | null => {
    let key = keys.get(file.path);
    if (key === undefined) {
      const bytes = read(file.path);
      if (bytes === null) return null;
      key = createHash("sha256").update(bytes).digest("hex");
      keys.set(file.path, key);
    }
    return key;
  };
  return {
    async get(key, options) {
      const file = list.files.find((entry) => keyOfFile(entry) === key);
      const bytes = file ? read(file.path) : null;
      if (!bytes) return null;
      const part = options ? bytes.slice(options.range.offset, options.range.offset + options.range.length) : bytes;
      return { body: new Response(part as Uint8Array<ArrayBuffer>).body as ReadableStream };
    },
  };
}
