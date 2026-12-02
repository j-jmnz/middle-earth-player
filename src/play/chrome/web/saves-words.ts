// The words the web app adds to Settings, Saves (docs/architecture.md, Web app): Saves holds the install row, the backup and the pictures, so its line in the list and its search words name them.
// The phone's catalog (settings-catalog.ts) says "Back up and restore" and finds the page by "backup restore file" only.

/** What a search for the Saves page also matches in the web app. */
export const SAVES_SEARCH_WORDS = "pictures download offline storage install home screen";

/** The line under Saves in the list: it names the pictures, and the install row where the browser shows one. */
export function savesSummary(installShows: boolean): string {
  return installShows ? "Install, back up, restore, pictures" : "Back up, restore, pictures";
}
