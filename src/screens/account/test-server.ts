// The real account server (accounts/worker.ts) behind an `AccountIo`, for the tests that run a whole sign-in or sync with no network: the io's fetch calls the Worker over the test kit's D1
// and R2, and `browser` is the player's browser, which follows the sign-in to the stubbed provider and comes back with the claim. Not part of the app.
import { vi } from "vitest";

import worker from "../../../accounts/worker";
import { HOST, makeKit, send, stubProviders, type Kit } from "../../../accounts/test-kit";
import { claimFromAddress } from "./claim";
import { ACCOUNT_HOST } from "./host";
import type { AccountFetch } from "./io";
import { testIo, type TestIo } from "./test-io";
import type { ReturnKind } from "./pending";

export type Server = { kit: Kit };

export function startServer(): Server {
  const kit = makeKit();
  stubProviders({
    "g-1": { provider: "google", id: "google-sub-1", label: "frodo@shire.example" },
    "g-2": { provider: "google", id: "google-sub-2", label: "sam@shire.example" },
    "d-1": { provider: "discord", id: "discord-id-1", label: "Frodo" },
  });
  return { kit };
}

export const stopServer = (): void => void vi.unstubAllGlobals();

/** An `AccountIo` whose requests go to the Worker. */
export function serverIo(server: Server, over: Partial<TestIo> = {}): TestIo {
  const fetchWorker: AccountFetch = async (url, init) => {
    const { body, ...rest } = init;
    // A real fetch sends the length of a body it holds in memory; a Request made here does not.
    const headers = { ...rest.headers, ...(typeof body === "string" || body instanceof Uint8Array ? { "content-length": String(typeof body === "string" ? new TextEncoder().encode(body).byteLength : body.byteLength) } : {}) };
    return worker.fetch(new Request(`${HOST}${url.slice(ACCOUNT_HOST.length)}`, { ...rest, headers, body: body === undefined ? null : (body as BodyInit) }), server.kit.env);
  };
  return testIo({ fetch: fetchWorker, ...over });
}

/**
 * The player's browser for the sign-in `opened` names: it goes to the provider and comes back with the code `code` (a stub provider answers it). Returns the claim the server handed back:
 * from the address for `web` and `app`, from the page for `poll`. `claim` is "" when the sign-in was refused.
 */
export async function browser(server: Server, opened: string, code: string): Promise<string> {
  const route = opened.slice(ACCOUNT_HOST.length);
  const start = await send(server.kit.env, "GET", route);
  const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
  const back = await send(server.kit.env, "GET", `/callback/${new URL(opened).pathname.split("/").pop()}?state=${state}&code=${code}`);
  const location = back.headers.get("location");
  if (location) return claimFromAddress(location) ?? "";
  return /class="code">([A-Z0-9 ]+)</.exec(back.text)?.[1] ?? "";
}

export const kinds: ReturnKind[] = ["web", "app", "poll"];