// The words of the Backup file panel on both Saves pages (web/backup-group.tsx, phone-saves.native.tsx): its title, its two buttons and the one muted line under them. The place is named
// as the page names it ("this computer" on the desktop and with a mouse, "this device" on a phone and a tablet).
export const BACKUP_TITLE = "Backup file";
export const MAKE_BACKUP = "Make a backup";
export const RESTORE = "Restore";

/** What the file holds and what Restore replaces, as one muted line. */
export const backupNote = (place: string): string => `Saves your campaigns, games, decks and runs to one file, wherever you choose. Restore replaces everything on ${place}, settings included, with a backup file.`;
