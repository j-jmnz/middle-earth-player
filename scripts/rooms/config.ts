// What `pnpm rooms deploy` reads from `rooms/wrangler.toml` after a production deploy. Pure, so config.test.ts runs it. The target parts and the host are the account server's reading of the same file shape
// (scripts/accounts/config.ts). The room server keeps no database and no placeholder id, so nothing is skipped for an unfilled value.

export { copiedFromTest, productionHost } from "../accounts/config.ts";

/**
 * What the room Worker answers to a plain `GET /` with no WebSocket upgrade: 426, before it reads an origin or a ticket (rooms/worker.ts). Any other answer (a 5xx, Cloudflare's 404 or 522 for a name with
 * no Worker, the account server's 401) means the host is not the room server.
 */
export const answersAsServer = (status: number): boolean => status === 426;
