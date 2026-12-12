// The list the Italian queue reads (source.ts): the generated rows everywhere, except on a loopback page of the web app that carries its own rows (the smoke's).
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ItalianFile } from "./files";

const GENERATED: ItalianFile[] = [{ key: "01001", path: "01/01001.jpg", sha256: "a".repeat(64), size: 10, width: 5, height: 7 }];
const OWN = { key: "01002", path: "01/01002.jpg", sha256: "b".repeat(64), size: 20, width: 5, height: 7 };

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("./it");
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function listAt(host: string | null, webApp: boolean, set: unknown) {
  vi.resetModules();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.doMock("./it", () => ({ ITALIAN_FILES: GENERATED }));
  if (webApp) vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
  if (host !== null) vi.stubGlobal("location", { hostname: host });
  vi.stubGlobal("__ITALIAN_FILES__", set);
  return (await import("./source")).ITALIAN_LISTED;
}

describe("the Italian list", () => {
  it("is the generated one, whatever a page sets, on the deployed site, the phone and the desktop", async () => {
    expect(await listAt("ringsplayer.app", true, [OWN])).toEqual(GENERATED);
    expect(await listAt("127.0.0.1", false, [OWN])).toEqual(GENERATED);
    expect(await listAt(null, true, [OWN])).toEqual(GENERATED);
  });

  it("is the page's own on a loopback page of the web app, when every row is well formed", async () => {
    expect(await listAt("127.0.0.1", true, [OWN])).toEqual([OWN]);
    expect(await listAt("localhost", true, [OWN])).toEqual([OWN]);
    expect(await listAt("127.0.0.1", true, [{ ...OWN, path: "https://evil.example/x.jpg" }])).toEqual(GENERATED);
    expect(await listAt("127.0.0.1", true, [{ ...OWN, sha256: "xyz" }])).toEqual(GENERATED);
    expect(await listAt("127.0.0.1", true, "rows")).toEqual(GENERATED);
  });
});
