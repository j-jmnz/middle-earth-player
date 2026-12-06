// The words the web app adds to Settings, Saves (docs/architecture.md, Web app): Saves holds the install row and the backup there, so a search for the install finds it, and its line in the
// list is the last backup's day (src/screens/settings/home.canvaskit.tsx). The phone's catalog (settings-catalog.ts) says "Back up and restore" and finds the page by its backup words only.
// The downloads are Storage's, a category of the catalog.

/** What a search for the Saves page also matches in the web app. */
export const SAVES_SEARCH_WORDS = "install home screen";
