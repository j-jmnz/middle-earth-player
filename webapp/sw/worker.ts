// The web app's service worker (docs/architecture.md, Web app; docs/plans/pwa-iphone-ipad.md, Phase 2). `pnpm webapp build` bundles this file into the export's root as `sw.js` with
// the build's files as SW_CONFIG (scripts/webapp/worker-file.ts). The logic is in the modules beside it; this file only hands the browser's events to them.
//
// There is no skipWaiting on install: a new worker waits until the page asks (config.skipMessage, from the update ribbon's Reload), so a page never changes code under the player.
// After its first install the worker claims the page, so the files that first session loads are kept too.
import { builtConfig } from "./config.ts";
import { respondTo } from "./fetch-handler.ts";
import { clean, precache } from "./lifecycle.ts";
import type { CachesLike, WorkerDeps } from "./store.ts";

// The worker's own scope, typed for what is used: the project's TypeScript has the page's DOM types, not the worker's.
type WorkerEvent = Event & { waitUntil(work: Promise<unknown>): void };
type FetchWorkerEvent = WorkerEvent & { request: Request; respondWith(response: Promise<Response>): void };
type MessageWorkerEvent = WorkerEvent & { data: unknown };
type WorkerScope = {
  addEventListener(type: "install" | "activate", listener: (event: WorkerEvent) => void): void;
  addEventListener(type: "fetch", listener: (event: FetchWorkerEvent) => void): void;
  addEventListener(type: "message", listener: (event: MessageWorkerEvent) => void): void;
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void> };
  location: { origin: string };
};

const scope = self as unknown as WorkerScope;
const config = builtConfig();
const deps: WorkerDeps = {
  caches: caches as unknown as CachesLike,
  fetch: (request, init) => fetch(request, init),
  origin: scope.location.origin,
};

scope.addEventListener("install", (event) => {
  event.waitUntil(precache(config, deps));
});

scope.addEventListener("activate", (event) => {
  // A cleanup that fails (a browser that would not delete) must not fail the activation: the stale files are dropped at the next one.
  event.waitUntil(clean(config, deps).catch(() => undefined).then(() => scope.clients.claim()));
});

scope.addEventListener("fetch", (event) => {
  const answer = respondTo(event.request, config, deps, (work) => event.waitUntil(work));
  if (answer) event.respondWith(answer);
});

scope.addEventListener("message", (event) => {
  const data = event.data;
  if (data != null && typeof data === "object" && (data as { type?: unknown }).type === config.skipMessage) event.waitUntil(scope.skipWaiting());
});
