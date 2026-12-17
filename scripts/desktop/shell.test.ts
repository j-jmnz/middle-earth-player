// The version a desktop build carries and the arguments it gives electron-builder (scripts/desktop/shell.ts, pack.ts).
import { readFileSync } from "node:fs";
import path from "node:path";

import { build } from "esbuild";
import { describe, expect, it } from "vitest";

import { APP_NAME } from "../../desktop/identity.ts";
import { builderArgs } from "./pack.ts";
import { appPackage, desktopVersion, pnpmCommand, ROOT, shellDefines, withoutNodeOptions } from "./shell.ts";

describe("desktopVersion", () => {
  it("is package.json's 0.0.0 without APP_VERSION and the tag's version with it", () => {
    expect(desktopVersion(undefined)).toBe("0.0.0");
    expect(desktopVersion("")).toBe("0.0.0");
    expect(desktopVersion("1.2.3")).toBe("1.2.3");
  });

  it("takes only what app.config.js takes", () => {
    for (const bad of ["v1.2.3", "1.2", "1.2.3-rc.1", "1.1000.0"]) expect(() => desktopVersion(bad), bad).toThrow();
  });
});

describe("appPackage", () => {
  const manifest = appPackage("1.2.3");

  it("names the shell's entry and carries the version and no dependency", () => {
    expect(manifest).toMatchObject({ name: "middle-earth-player", productName: APP_NAME, version: "1.2.3", main: "main.js" });
    expect(manifest).not.toHaveProperty("dependencies");
  });

  it("has what a .deb needs: a description, a homepage and an author with an address", () => {
    expect(manifest).toMatchObject({ description: expect.any(String), homepage: expect.stringContaining("github.com"), author: { email: expect.any(String) } });
  });
});

describe("builderArgs", () => {
  it("builds for the platform it runs on, with the version and the Electron version, and publishes nothing", () => {
    const args = builderArgs("1.2.3", "45.2.1", "linux", ["--dir"]);
    expect(args).toEqual(["exec", "electron-builder", "--config", "desktop/electron-builder.yml", "--linux", "-c.extraMetadata.version=1.2.3", "-c.electronVersion=45.2.1", "--publish", "never", "--dir"]);
    expect(builderArgs("0.0.0", "45.2.1", "win32", [])).toContain("--win");
    expect(builderArgs("0.0.0", "45.2.1", "darwin", [])).toContain("--mac");
    expect(() => builderArgs("0.0.0", "45.2.1", "freebsd", [])).toThrow(/freebsd/);
    expect(builderArgs("0.0.0", "45.2.1", "linux", [], "/tmp/electron")).toContain("-c.electronDownload.cache=/tmp/electron");
    expect(builderArgs("0.0.0", "45.2.1", "linux", []).some((arg) => arg.startsWith("-c.electronDownload"))).toBe(false);
  });
});

describe("electron-builder.yml", () => {
  const yml = readFileSync(path.join(import.meta.dirname, "..", "..", "desktop", "electron-builder.yml"), "utf8");

  it("keeps the export outside the asar, in resources/web, where the shell serves it from", () => {
    expect(yml).toMatch(/extraResources:\n  - from: desktop\/build\/web\n    to: web/);
    expect(yml).toContain("app: desktop/build/app");
  });

  it("builds the targets the plan names: NSIS and a zip, a universal dmg, an AppImage and a deb", () => {
    for (const target of ["target: nsis", "target: zip", "target: dmg\n      arch: universal", "target: AppImage", "target: deb"]) expect(yml).toContain(target);
    expect(yml).toContain('identity: "-"');
  });
});

describe("pnpmCommand", () => {
  const args = ["exec", "expo", "export", "--output-dir", "C:\\Users\\Ann Lee\\repo\\web"];
  it("runs pnpm's own script with this Node under pnpm, so no shell splits a path", () => {
    expect(pnpmCommand(args, { npm_execpath: "/pnpm/bin/pnpm.cjs" } as Record<string, string>, "win32")).toEqual({ command: process.execPath, args: ["/pnpm/bin/pnpm.cjs", ...args], shell: false });
  });

  it("runs pnpm directly off Windows, and through cmd with quoted arguments on it", () => {
    expect(pnpmCommand(args, {} as Record<string, string>, "linux")).toEqual({ command: "pnpm", args, shell: false });
    const windows = pnpmCommand(args, {} as Record<string, string>, "win32");
    expect(windows.shell).toBe(true);
    expect(windows.args.at(-1)).toBe('"C:\\Users\\Ann Lee\\repo\\web"');
    expect(windows.args.slice(0, 4)).toEqual(["exec", "expo", "export", "--output-dir"]);
  });

  it("quotes for cmd every argument with a character cmd acts on, and refuses one cmd would still read", () => {
    const quoted = (arg: string) => pnpmCommand([arg], {} as Record<string, string>, "win32").args[0];
    for (const arg of ["a&calc", "a|b", "a^b", "a<b", "a>b", "(a)", "C:\\R&D\\web"]) expect(quoted(arg), arg).toBe(`"${arg}"`);
    expect(quoted("")).toBe('""');
    expect(quoted("-c.extraMetadata.version=1.2.3")).toBe("-c.extraMetadata.version=1.2.3");
    for (const arg of ["%PATH%", "a\nb", "a\r\nwhoami", 'say "hi"', 'a"&calc&"']) expect(() => quoted(arg), JSON.stringify(arg)).toThrow("cmd cannot take");
    // Off Windows, and under pnpm, no shell reads the arguments, so they pass as they are.
    expect(pnpmCommand(["%PATH%", "a&b"], {} as Record<string, string>, "linux").args).toEqual(["%PATH%", "a&b"]);
  });
});

describe("withoutNodeOptions", () => {
  it("unsets NODE_OPTIONS and keeps the rest", () => {
    expect(withoutNodeOptions({ NODE_OPTIONS: "--disable-warning=X", PATH: "/bin" })).toEqual({ NODE_OPTIONS: undefined, PATH: "/bin" });
  });
});

describe("shellDefines", () => {
  // desktop/pictures.ts as the bundle sees it: esbuild puts the define in place of the name, and the shell reads FULL_PICTURES.
  async function fullPictures(pictures: string | undefined): Promise<boolean> {
    const out = await build({ entryPoints: [path.join(ROOT, "desktop", "pictures.ts")], bundle: true, write: false, format: "cjs", platform: "node", define: shellDefines(pictures), logLevel: "silent" });
    const module = { exports: {} as { FULL_PICTURES?: boolean } };
    new Function("module", "exports", out.outputFiles[0]?.text ?? "")(module, module.exports);
    return module.exports.FULL_PICTURES === true;
  }

  it("makes a full shell only with PICTURES=full", async () => {
    expect(await fullPictures("full")).toBe(true);
    expect(await fullPictures(undefined)).toBe(false);
    expect(await fullPictures("")).toBe(false);
    expect(() => shellDefines("lean")).toThrow(/PICTURES/);
  });

  it("leaves a shell lean when nothing defines the name (a checkout, a test)", async () => {
    expect((await import("../../desktop/pictures.ts")).FULL_PICTURES).toBe(false);
  });
});
