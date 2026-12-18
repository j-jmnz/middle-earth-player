// Keeping one fan-made picture (docs/architecture.md, Fan-made pictures on the phone and the desktop): it is downloaded to a part file, its SHA-256 is read, and only a file that matches its hash, and is no larger than its listed size, is
// moved to its name. Anything else leaves nothing: the part file is deleted. The disk is a seam (`Disk`), so keep.test.ts runs this with a fake one; the phone's is backend.native.ts, and the desktop's
// is the main process's own twin of this function (desktop/fan-made.ts), since desktop/ imports nothing from src/.
import { statusFromDownloadError } from "../policy";

/** Why a picture was not kept. Each ends in a line on the Storage page (words.ts). */
export const FAILURES = ["offline", "missing", "damaged", "no-room", "failed"] as const;
export type Failure = (typeof FAILURES)[number];

export type Disk = {
  /** Downloads `url` into the part file `part`; rejects on a network error or an HTTP status other than 200 (the message names the status as `HTTP 404`). */
  download(url: string, part: string): Promise<void>;
  /** The size of the part file in bytes. */
  size(part: string): Promise<number>;
  /** The lowercase hex SHA-256 of the part file. */
  digest(part: string): Promise<string>;
  /** Moves the part file to the name of `sha256`, replacing a file there. */
  settle(part: string, sha256: string): Promise<void>;
  /** Deletes the part file if it is there; never rejects. */
  discard(part: string): Promise<void>;
};

const NO_SPACE = /ENOSPC|no space|not enough (?:space|storage)|disk (?:is )?full|quota/i;

/** The statuses that mean the site does not have the picture. */
export const ABSENT: readonly number[] = [404, 410];

/** The failure an error from the disk or the network means. A status of `absent` (404 or 410) is the site not having the picture; no status and no sign of a full disk is the network. */
export function failureOf(error: unknown, absent: readonly number[] = ABSENT): Failure {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (NO_SPACE.test(message)) return "no-room";
  const status = statusFromDownloadError(error);
  if (status !== null && absent.includes(status)) return "missing";
  return status === null ? "offline" : "failed";
}

/** The part file's name for a hash. */
export const partOf = (sha256: string): string => `${sha256}.part`;

/** Downloads `url`, checks it against `sha256` and keeps it; null when the file is kept, else why not. A file larger than `maxBytes` (the size the list gives) is not kept. The part file is gone in every case. `absent` names the statuses that mean the picture is not there (the Italian bucket answers 403 for an object it lacks). */
export async function keepPicture(disk: Disk, sha256: string, url: string, maxBytes: number, absent: readonly number[] = ABSENT): Promise<Failure | null> {
  const part = partOf(sha256);
  try {
    await disk.download(url, part);
  } catch (error: unknown) {
    await disk.discard(part);
    return failureOf(error, absent);
  }
  try {
    if ((await disk.size(part)) > maxBytes || (await disk.digest(part)) !== sha256) {
      await disk.discard(part);
      return "damaged";
    }
    await disk.settle(part, sha256);
    return null;
  } catch (error: unknown) {
    // The file arrived: what failed is reading or moving it, which is a full disk or nothing the player can name.
    await disk.discard(part);
    return failureOf(error) === "no-room" ? "no-room" : "failed";
  }
}
