// The Origin rule of an upgrade request (docs/architecture.md, Room server, The Worker). A browser sends its page's origin on a WebSocket request and a script cannot change it, so an origin that is not the app's
// is refused. The desktop app sends `app://middle-earth-player`. A phone app is not a browser page: React Native sends the room server's own address as the origin (`https://<the request's host>`), another client
// sends none. Both are allowed, since the ticket is the check that counts, and the Worker serves no page, so no script runs on its own origin.

/** Whether a request with this `Origin` header (null when absent) may open a socket, against the comma-separated list of the app's origins and `own`, the origin of the request's own address. */
export function originAllowed(origin: string | null, allowed: string, own: string): boolean {
  if (origin === null || origin === own) return true;
  return allowed.split(",").map((item) => item.trim()).filter((item) => item !== "").includes(origin);
}
