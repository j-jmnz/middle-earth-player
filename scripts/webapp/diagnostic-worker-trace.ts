// Runs only inside the smoke's diagnostic worker (diagnostic-worker.ts), before the real worker's code: it wraps the worker's own globals so that every step of an answer is reported on a BroadcastChannel
// with how it ended: the cache match (hit, miss, threw), a body read, the network fetch, and `respondWith`'s promise. The real worker's code is bundled untouched beside it. Nothing here is in `sw.js` of an export.
import { TRACE_CHANNEL, type TraceStep } from "./diagnostic-worker-channel.ts";

const instance = Math.random().toString(36).slice(2, 8);
const channel = new BroadcastChannel(TRACE_CHANNEL);

function report(op: string, url: string, outcome: string, started: number): void {
  const step: TraceStep = { at: Date.now(), instance, op, url, outcome, ms: Math.round(performance.now() - started) };
  channel.postMessage(step);
}

const named = (error: unknown): string => {
  const found = error as { name?: string; message?: string };
  return `${found.name ?? "Error"}: ${(found.message ?? String(error)).slice(0, 100)}`;
};

const urlOf = (input: unknown): string => (typeof input === "string" ? input : ((input as { url?: string }).url ?? ""));

const scope = self as unknown as { fetch: typeof fetch; addEventListener: (type: string, listener: (event: never) => void, options?: unknown) => void };

const realFetch = scope.fetch.bind(self);
scope.fetch = (input, init) => {
  const started = performance.now();
  return realFetch(input, init).then(
    (response) => {
      report("net", urlOf(input), String(response.status), started);
      return response;
    },
    (error: unknown) => {
      report("net", urlOf(input), `rejected ${named(error)}`, started);
      throw error;
    },
  );
};

const realMatch = Cache.prototype.match;
Cache.prototype.match = async function (this: Cache, request?: RequestInfo | URL, options?: CacheQueryOptions) {
  const started = performance.now();
  try {
    const hit = await realMatch.call(this, request as RequestInfo, options);
    report("match", urlOf(request), hit ? "hit" : "miss", started);
    return hit;
  } catch (error) {
    report("match", urlOf(request), `threw ${named(error)}`, started);
    throw error;
  }
};

const realBlob = Response.prototype.blob;
Response.prototype.blob = function (this: Response) {
  const started = performance.now();
  const url = this.url || "(a response made by the worker)";
  return realBlob.call(this).then(
    (blob) => {
      report("blob", url, `${blob.size} bytes`, started);
      return blob;
    },
    (error: unknown) => {
      report("blob", url, `threw ${named(error)}`, started);
      throw error;
    },
  );
};

type Fetching = { request: Request; respondWith(answer: Promise<Response>): void };
const realAdd = scope.addEventListener.bind(self);
scope.addEventListener = (type, listener, options) => {
  if (type !== "fetch") return realAdd(type, listener, options);
  realAdd(
    type,
    ((event: Fetching) => {
      const started = performance.now();
      const url = event.request.url;
      report("fetch", url, `${event.request.method} range ${event.request.headers.get("range") ?? "none"} cache ${event.request.cache} mode ${event.request.mode}`, started);
      const respondWith = event.respondWith.bind(event);
      event.respondWith = (answer) =>
        respondWith(
          Promise.resolve(answer).then(
            (response) => {
              report("respondWith", url, `answered ${response.status}`, started);
              return response;
            },
            (error: unknown) => {
              report("respondWith", url, `rejected ${named(error)}`, started);
              throw error;
            },
          ),
        );
      (listener as (event: Fetching) => void)(event);
    }) as (event: never) => void,
    options,
  );
};
