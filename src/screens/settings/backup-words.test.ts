// The Backup file panel's words (backup-words.ts): the title, the two buttons and the one line, with the place named as the page names it.
import { describe, expect, it } from "vitest";

import { BACKUP_TITLE, backupNote, MAKE_BACKUP, RESTORE } from "./backup-words";

describe("the Backup file panel's words", () => {
  it("name the panel and its two buttons", () => {
    expect([BACKUP_TITLE, MAKE_BACKUP, RESTORE]).toEqual(["Backup file", "Make a backup", "Restore"]);
  });

  it("say what the file holds and what Restore replaces, in the place's name", () => {
    expect(backupNote("this device")).toBe("Saves your campaigns, games, decks and runs to one file, wherever you choose. Restore replaces everything on this device, settings included, with a backup file.");
    expect(backupNote("this computer")).toContain("replaces everything on this computer, settings included");
  });
});
