// What the web app smoke knows of the network it switched off (webapp-smoke.ts). Playwright's `requestfailed` event arrives after the request ended, and a request that began while the
// context was offline can end just after `setOffline(false)` brought the network back (a large file the page asked for offline, answered by a worker that had to wait for the network): reading
// the flag then would count that failure as an online one. So each request is stamped when it starts, and a failure is judged by what the network was during the whole life of the request.
import type { BrowserContext, Request } from "playwright";

/** The network at the moment a request starts: whether it was off, and how many times it has been switched off so far. */
export type Stamp = { offline: boolean; switchedOff: number };

/** Whether the page was offline at any time between a request's start and now: at its start, now, or in between (the network was switched off since). Pure. */
export function offlineDuring(start: Stamp, now: Stamp): boolean {
  return start.offline || now.offline || now.switchedOff !== start.switchedOff;
}

/**
 * Whether a failed request is expected: a card picture the device has not kept (the picture queue's work), or a large file whose request was offline at any time while it lived. A shell file,
 * and a large file that failed with the network on the whole time, are not expected. Pure.
 */
export function expectedFailure(args: { scan: boolean; largeFile: boolean; start: Stamp; now: Stamp }): boolean {
  return args.scan || (args.largeFile && offlineDuring(args.start, args.now));
}

/** The smoke's view of its context's network. */
export type OfflineTracker = {
  /** Whether the context is offline now. */
  offline: () => boolean;
  /** Stamps a request when it starts. */
  started: (request: Request) => void;
  /** Whether the request was offline at any time since its start (for one never stamped, only whether the network is off now: the judgement before the stamps). */
  wasOffline: (request: Request) => boolean;
  /** Whether the network is off, or was switched on again within `ms` (what a log of a failed request still belongs to). */
  offlineWithin: (ms: number) => boolean;
  /** Whether the network was switched, off or on, within `ms` (what a log of a failed load of a blob address still belongs to). */
  switchedWithin: (ms: number) => boolean;
  /** The network's state now, for `expectedFailure`. */
  now: () => Stamp;
  /** The request's stamp from its start, or the state now when it was never stamped. */
  stampOf: (request: Request) => Stamp;
};

/** Follows the context's `setOffline`, which Playwright does not let a page of the check read back. The flag is on before the call is made and off only after it has resolved. */
export function trackOffline(context: BrowserContext): OfflineTracker {
  let offline = false;
  let switchedOff = 0;
  let backAt = 0;
  let switchedAt = 0;
  const stamps = new WeakMap<Request, Stamp>();
  const set = context.setOffline.bind(context);
  const now = (): Stamp => ({ offline, switchedOff });
  context.setOffline = async (value: boolean) => {
    if (value) {
      offline = true;
      switchedOff += 1;
      switchedAt = Date.now();
      await set(true);
      switchedAt = Date.now();
      return;
    }
    await set(false);
    offline = false;
    backAt = Date.now();
    switchedAt = backAt;
  };
  const stampOf = (request: Request): Stamp => stamps.get(request) ?? now();
  return {
    offline: () => offline,
    offlineWithin: (ms) => offline || Date.now() - backAt <= ms,
    switchedWithin: (ms) => Date.now() - switchedAt <= ms,
    started: (request) => void stamps.set(request, now()),
    wasOffline: (request) => offlineDuring(stampOf(request), now()),
    now,
    stampOf,
  };
}
