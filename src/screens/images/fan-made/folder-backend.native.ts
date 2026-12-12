// The phone's side of a picture download (docs/architecture.md, Fan-made pictures on the phone and the desktop; Official pictures on the phone and the desktop): expo-file-system, which the picture queue and the booklets
// already use, in a folder of its own under the app's documents. A picture is downloaded to `<sha256>.part`, checked against its hash and renamed to `<sha256>`; a part file a closed app left is deleted at the
// next launch. Nothing else is stored, and the only address asked is the one `urlOf` gives for a hash (null for a hash it does not know, which is then not fetched).
import { Directory, File, Paths } from "expo-file-system";
import { excludeImageDirectoryFromBackup } from "image-backup-exclusion";

import { isSha256 } from "./files";
import { ABSENT, keepPicture, type Disk } from "./keep";
import type { Backend } from "./run";

export type FolderOptions = {
  /** The folder's name under the app's documents. */
  folder: string;
  /** The address of a hash's file, or null. */
  urlOf: (sha256: string) => string | null;
  /** The size the list gives a hash, when it names it: a listed file's size is then not read from the disk (a folder of thousands is read at launch). */
  sizeOf?: (sha256: string) => number | undefined;
  /** The HTTP statuses that mean the site does not have the picture; 404 and 410 when not given. */
  absent?: readonly number[];
};

export function folderBackend(options: FolderOptions): Backend {
  let folder: Directory | null = null;

  // Made on first use; kept out of the device backup like the picture folder (the pictures come back by download).
  function directory(): Directory {
    if (folder) return folder;
    const made = new Directory(Paths.document, options.folder);
    if (!made.exists) {
      made.create();
      excludeImageDirectoryFromBackup(made.uri);
    }
    folder = made;
    return made;
  }

  const fileOf = (name: string): File => new File(directory(), name);

  const disk: Disk = {
    download: async (url, part) => {
      await File.downloadFileAsync(url, fileOf(part), { idempotent: true });
    },
    size: (part) => Promise.resolve(fileOf(part).size),
    digest: async (part) => (await fileOf(part).digest("SHA-256")).toLowerCase(),
    settle: (part, sha256) => {
      const target = fileOf(sha256);
      if (target.exists) target.delete();
      fileOf(part).rename(sha256);
      return Promise.resolve();
    },
    discard: (part) => {
      try {
        const file = fileOf(part);
        if (file.exists) file.delete();
      } catch {
        // A part file that cannot be deleted is deleted by the next scan.
      }
      return Promise.resolve();
    },
  };

  return {
    held: () => {
      const held = new Map<string, number>();
      for (const entry of directory().list()) {
        if (!(entry instanceof File)) continue;
        if (isSha256(entry.name)) held.set(entry.name, options.sizeOf?.(entry.name) ?? entry.size);
        else entry.delete();
      }
      return Promise.resolve(held);
    },
    // Every name built here is a checked hash, so no path leaves the folder.
    fetch: (sha256, size) => {
      const url = isSha256(sha256) ? options.urlOf(sha256) : null;
      return url === null ? Promise.resolve("failed") : keepPicture(disk, sha256, url, size, options.absent ?? ABSENT);
    },
    remove: (sha256) => {
      if (!isSha256(sha256)) return Promise.resolve();
      const file = fileOf(sha256);
      if (file.exists) file.delete();
      return Promise.resolve();
    },
    uri: (sha256) => {
      if (!isSha256(sha256)) throw new Error("A picture is named by its SHA-256");
      return fileOf(sha256).uri;
    },
    free: () => Promise.resolve(Paths.availableDiskSpace),
  };
}
