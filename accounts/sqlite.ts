// The check an upload passes before it is stored: the bytes start as a SQLite database does (the app's backup file is its whole `user.db`). The app's own check is
// `hasSqliteHeader` in src/screens/settings/web/backup-file.ts; this Worker imports nothing from src/, so it keeps its own.
const HEADER = "SQLite format 3\u0000";

export function startsAsSqlite(bytes: Uint8Array): boolean {
  return bytes.length >= HEADER.length && [...HEADER].every((char, at) => bytes[at] === char.charCodeAt(0));
}
