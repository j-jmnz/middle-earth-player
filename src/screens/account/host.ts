// The account server's origin (docs/architecture.md, Accounts): the one place in src/ that names it. scripts/checks/account-contained.test.ts holds that.
export const ACCOUNT_HOST = "https://account.ringsplayer.app";

/**
 * Whether the account server exists. While it is false the app shows no trace of accounts: no Online save group on the Saves pages, no automatic upload, no Settings search word, no request.
 * The change that fills `accounts/wrangler.toml` with the real ids sets it to true, and scripts/checks/account-live.test.ts fails while it is true and the file still holds a placeholder.
 */
export const ACCOUNT_SERVER_LIVE = false;

/** Whether the account server counts as live: `seam` (a test's) when given, the constant otherwise. The one gate the group, the automatic upload and the Settings search read. */
export const accountLive = (seam?: boolean): boolean => seam ?? ACCOUNT_SERVER_LIVE;
