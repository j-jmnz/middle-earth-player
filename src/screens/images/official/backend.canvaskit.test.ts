// The desktop's official backend (backend.canvaskit.ts): only inside the shell, whose `pictures` object it wraps; the web app, the dev browser and an older shell without the object get none. A download
// sends the hash with the picture's listed site name, and a hash the list does not name is never sent. A picture is read at the page's own origin.
import { afterEach, describe, expect, it, vi } from "vitest";

import { DESKTOP_API } from "../../../ui/web/desktop-api";
import type { OfficialFile } from "./files";

afterEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.doUnmock("./list");
});

const SHA = "a".repeat(64);
const NAME = `01001.${"0".repeat(32)}.jpg`;
const FILES: OfficialFile[] = [{ key: "01001", name: NAME, sha256: SHA, size: 10, width: 1, height: 1 }];

async function load(shell: unknown, webApp = false) {
  vi.resetModules();
  vi.doMock("./list", () => ({ OFFICIAL_FILES: FILES }));
  vi.stubGlobal(DESKTOP_API, shell);
  vi.stubGlobal("location", { origin: "app://middle-earth-player" });
  if (webApp) vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
  return import("./backend.canvaskit");
}

const shellOf = (answer: unknown = null) => ({ pictures: { held: vi.fn(() => Promise.resolve({ [SHA]: 10, odd: 1 })), fetch: vi.fn(() => Promise.resolve(answer)), remove: vi.fn(() => Promise.resolve()), free: vi.fn(() => Promise.resolve(5)) } });

describe("the desktop's official backend", () => {
  it("is none without the shell, with a shell that has no pictures members, and in the web app", async () => {
    expect((await load(undefined)).officialBackend).toBeNull();
    expect((await load({ fanMade: shellOf().pictures })).officialBackend).toBeNull();
    expect((await load({ pictures: { held: () => Promise.resolve({}) } })).officialBackend).toBeNull();
    expect((await load(shellOf(), true)).officialBackend).toBeNull();
  });

  it("sends a listed hash with its site name, and never a hash the list does not name", async () => {
    const shell = shellOf();
    const backend = (await load(shell)).officialBackend;
    expect(await backend?.fetch(SHA, 10)).toBeNull();
    expect(shell.pictures.fetch).toHaveBeenCalledWith(SHA, NAME);
    expect(await backend?.fetch("b".repeat(64), 10)).toBe("failed");
    expect(shell.pictures.fetch).toHaveBeenCalledTimes(1);
  });

  it("reads what is held, a failure and the picture's address on the page's own origin", async () => {
    const backend = (await load(shellOf("missing"))).officialBackend;
    expect(await backend?.held()).toEqual(new Map([[SHA, 10]]));
    expect(await backend?.fetch(SHA, 10)).toBe("missing");
    expect(backend?.uri(SHA)).toBe(`app://middle-earth-player/pictures/${SHA}`);
    expect(await backend?.free()).toBe(5);
  });
});
