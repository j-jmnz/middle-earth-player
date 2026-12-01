// The `Range` header of a request for a file the worker holds whole (Safari's audio and pdf.js ask for parts). Pure, so a test reads every form.

export type ByteRange = { start: number; end: number };

/**
 * The bytes a `Range` header asks for in a file of `size` bytes: `bytes=a-b`, `bytes=a-` and `bytes=-n` (the last n bytes). `null` when there is no header, or when it is a form the
 * worker does not answer in parts (another unit, several ranges), which a server may answer with the whole file; "unsatisfiable" when the start is past the end of the file.
 * An end past the file is the file's last byte.
 */
export function parseRange(header: string | null, size: number): ByteRange | "unsatisfiable" | null {
  if (header === null) return null;
  const match = /^\s*bytes\s*=\s*(\d*)\s*-\s*(\d*)\s*$/i.exec(header);
  if (!match) return null;
  const first = match[1] ?? "";
  const last = match[2] ?? "";
  if (first === "" && last === "") return null;
  if (first === "") {
    const count = Number(last);
    if (count === 0 || size === 0) return "unsatisfiable";
    return { start: Math.max(0, size - count), end: size - 1 };
  }
  const start = Number(first);
  const end = last === "" ? size - 1 : Math.min(Number(last), size - 1);
  if (start >= size) return "unsatisfiable";
  if (end < start) return null;
  return { start, end };
}
