// The account server: a Cloudflare Worker at account.ringsplayer.app (docs/architecture.md, Accounts) that signs a player in with Google or Discord and keeps one online copy of their
// saves and the tables of online play. It is called by the app and, through the `RoomDesk` entrypoint, by the room server. D1 holds the rows, R2 the files; it stores no email and no provider name (the display name is
// the player's own pick), sets no cookie and keeps no request log (wrangler.toml). A Worker module exports its handlers, the scheduled run and its entrypoint classes, so each route is in its own file.
import type { Call } from "./auth.ts";
import { originAllowed, preflight, withCors } from "./cors.ts";
import type { Context, Env } from "./env.ts";
import { fontFile, isFontName } from "./fonts.ts";
import { fail } from "./http.ts";
import { errorPage, PAGE_LINES } from "./pages.ts";
import { isProvider } from "./providers.ts";
import { purgeRates } from "./rates.ts";
import { deleteAccount, join } from "./routes-account.ts";
import { readFeatsForBot } from "./routes-bot.ts";
import { postFeats } from "./routes-feats.ts";
import { livePosts, postToDiscord, removeFromDiscord } from "./routes-post.ts";
import { deleteBlock, getBlocks, postBlock } from "./routes-blocks.ts";
import { getPreview, getPublic } from "./routes-lobby.ts";
import { getProfile, putName } from "./routes-profile.ts";
import { getRemind, postRemind, putRemind } from "./routes-remind.ts";
import { getTell, putTell } from "./routes-tell.ts";
import { moderate } from "./routes-moderate.ts";
import { askTicket, getRooms, resolveShortCode } from "./routes-rooms.ts";
import { getFacts, getFile, getPrevious, putFile } from "./routes-save.ts";
import { createFromGrant, makeLink, signOut, whoAmI } from "./routes-session.ts";
import { ownerStart } from "./routes-owner.ts";
import { callback, proceed, signIn } from "./routes-signin.ts";
import { purgeChat } from "./store-chat.ts";
import { purgePending } from "./store-pending.ts";
import { purgeReminders } from "./store-reminders.ts";
import { purgeTells } from "./store-tell.ts";
import { purgeRoomsWithPosts } from "./table-post.ts";
import { purgeSafetyCopies } from "./store-saves.ts";

export { RoomDesk } from "./room-desk.ts";

type Handler = (call: Call) => Promise<Response>;

/** The API routes by path, each with the handler of its methods. */
const API: Record<string, Partial<Record<string, Handler>>> = {
  "/session": { GET: whoAmI, POST: createFromGrant, DELETE: signOut },
  "/session/link": { POST: makeLink },
  "/account/join": { POST: join },
  "/account": { DELETE: deleteAccount },
  "/feats": { POST: postFeats },
  "/bot/feats": { POST: readFeatsForBot },
  "/bot/moderate": { POST: moderate },
  "/feats/post": { POST: postToDiscord, DELETE: removeFromDiscord },
  "/feats/posts": { GET: livePosts },
  "/save": { GET: getFacts, PUT: putFile },
  "/save/file": { GET: getFile },
  "/save/previous": { GET: getPrevious },
  "/profile": { GET: getProfile },
  "/profile/name": { PUT: putName },
  "/profile/remind": { GET: getRemind, PUT: putRemind },
  "/profile/tell": { GET: getTell, PUT: putTell },
  "/rooms/remind": { POST: postRemind },
  "/rooms": { GET: getRooms },
  "/rooms/public": { GET: getPublic },
  "/rooms/preview": { GET: getPreview },
  "/blocks": { GET: getBlocks, POST: postBlock, DELETE: deleteBlock },
  "/rooms/ticket": { POST: askTicket },
  "/rooms/resolve": { POST: resolveShortCode },
};

// The routes a browser is sent to, not called from a page: a top-level navigation has no CORS origin to check. `/continue` is the confirm page's own form, which posts from this origin. `/owner/stats` is the
// owner's statistics page (routes-owner.ts).
const BROWSER = /^\/(sign-in|callback)\/([a-z]+)$|^\/continue$|^\/owner\/stats$/;
// The fonts the pages load from this server (fonts.ts). Public files, so they read no origin and carry no CORS headers.
const FONT = /^\/fonts\/([a-z0-9-]+\.ttf)$/;

function notAllowed(methods: string[]): Response {
  const response = fail(405, "method_not_allowed", `Use ${methods.join(", ")}`);
  response.headers.set("allow", methods.join(", "));
  return response;
}

async function route(call: Call): Promise<Response> {
  const { request, url } = call;
  const browser = BROWSER.exec(url.pathname);
  if (url.pathname === "/continue") return request.method === "POST" ? proceed(call) : notAllowed(["POST"]);
  if (url.pathname === "/owner/stats") return request.method === "GET" ? ownerStart(call) : notAllowed(["GET"]);
  if (browser) {
    const provider = browser[2] ?? "";
    if (!isProvider(provider)) return fail(404, "not_found", "No such provider");
    if (request.method !== "GET") return notAllowed(["GET"]);
    return browser[1] === "sign-in" ? signIn(call, provider) : callback(call, provider);
  }
  const methods = Object.prototype.hasOwnProperty.call(API, url.pathname) ? API[url.pathname] : undefined;
  if (!methods) return fail(404, "not_found", "No such route");
  const handler = Object.prototype.hasOwnProperty.call(methods, request.method) ? methods[request.method] : undefined;
  if (!handler) return notAllowed(Object.keys(methods));
  return handler(call);
}

export default {
  async fetch(request: Request, env: Env, context?: Context): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return preflight(env, request);
    const font = FONT.exec(url.pathname);
    if (font) {
      const name = font[1] ?? "";
      if (!isFontName(name)) return fail(404, "not_found", "No such font");
      return request.method === "GET" || request.method === "HEAD" ? fontFile(name) : notAllowed(["GET", "HEAD"]);
    }
    const call: Call = { env, request, url, now: Date.now(), after: (work) => (context ? context.waitUntil(work) : void work.catch(() => undefined)) };
    if (!BROWSER.test(url.pathname) && !originAllowed(env, request)) return fail(403, "forbidden", "This origin may not use the account server");
    try {
      const response = await route(call);
      return BROWSER.test(url.pathname) ? response : withCors(env, request, response);
    } catch {
      // The cause is not logged (no request logs): a client gets a plain failure and tries again. A browser route answers in a page.
      if (BROWSER.test(url.pathname)) return errorPage(503, PAGE_LINES.unavailable);
      return withCors(env, request, fail(500, "internal", "The account server failed: try again"));
    }
  },

  /** The daily run (wrangler.toml, `triggers`): deletes what expired, so no row or file outlives its time. */
  async scheduled(_event: unknown, env: Env, context: Context): Promise<void> {
    const now = Date.now();
    context.waitUntil(Promise.all([purgePending(env.DB, now), purgeRates(env.DB, now), purgeRoomsWithPosts(env, now), purgeReminders(env.DB, now), purgeTells(env.DB, now), purgeChat(env.DB, now), purgeSafetyCopies(env, now)]));
  },
};
