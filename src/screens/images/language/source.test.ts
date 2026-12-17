// The list the Italian queue reads (source.ts): the generated rows everywhere, except on a loopback page of the web app that carries its own rows (the smoke's).
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ItalianFile } from "./files";

const GENERATED: ItalianFile[] = [{ key: "01001", path: "01/01001.jpg", sha256: "a".repeat(64), size: 10, width: 5, height: 7 }];
const OWN = { key: "01002", path: "01/01002.jpg", sha256: "b".repeat(64), size: 20, width: 5, height: 7 };

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("./it");
  vi.doUnmock("./es");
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

describe("the Spanish and German lists", () => {
  const PREPARED = [{ key: "01001", sha256: "c".repeat(64), size: 30, width: 336, height: 480 }];
  const OWN_ES = { key: "01002", sha256: "d".repeat(64), size: 40, width: 336, height: 480 };

  async function listsAt(host: string | null, webApp: boolean, set: unknown) {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.doMock("./it", () => ({ ITALIAN_FILES: GENERATED }));
    vi.doMock("./es", () => ({ SPANISH_FILES: PREPARED }));
    if (webApp) vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    if (host !== null) vi.stubGlobal("location", { hostname: host });
    vi.stubGlobal("__LANGUAGE_FILES__", set);
    return (await import("./source")).LISTED;
  }

  it("gives each prepared row its site path, and an empty list when the pack wrote none", async () => {
    const lists = await listsAt("ringsplayer.app", true, { es: [OWN_ES] });
    expect(lists.es).toEqual([{ ...PREPARED[0], path: `es/${"c".repeat(64)}` }]);
    expect(lists.de).toEqual([]);
    expect(lists.it).toEqual(GENERATED);
  });

  it("takes the page's own rows only on a loopback page of the web app, and only well formed ones", async () => {
    expect((await listsAt("127.0.0.1", true, { es: [OWN_ES] })).es).toEqual([{ ...OWN_ES, path: `es/${"d".repeat(64)}` }]);
    expect((await listsAt("127.0.0.1", false, { es: [OWN_ES] })).es).toHaveLength(1);
    expect((await listsAt("127.0.0.1", false, { es: [OWN_ES] })).es[0]?.key).toBe("01001");
    expect((await listsAt("127.0.0.1", true, { es: [{ ...OWN_ES, sha256: "xyz" }] })).es[0]?.key).toBe("01001");
    expect((await listsAt("127.0.0.1", true, "rows")).es[0]?.key).toBe("01001");
  });
});
