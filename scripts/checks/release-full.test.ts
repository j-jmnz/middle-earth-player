// The full builds (docs/releasing.md, Full builds): full.yml read as text (release-jobs.ts), and its scripts run with a fake gh.
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { GITHUB, jobs } from "./release-jobs.ts";
import { ROOT } from "./tracked.ts";

const file = path.join(GITHUB, "full.yml");
const text = readFileSync(file, "utf8");
const all = jobs(file);
const release = jobs(path.join(GITHUB, "release.yml"));

describe("full.yml", () => {
  it("builds one release at a time, a dry run by default, apart from the release's queue", () => {
    expect(text).toMatch(/ {6}tag:\n.*\n {8}type: string\n {8}default: ""\n/);
    expect(text).toMatch(/ {6}dry_run:\n.*\n {8}type: boolean\n {8}default: true\n/);
    expect(text).toContain("group: full-builds\n  cancel-in-progress: false");
    expect(text).not.toContain("release-pipeline");
  });

  it("checks out the planned commit in every job that builds or publishes", () => {
    for (const [name, body] of all) if (name !== "plan") expect(body, name).toMatch(/uses: actions\/checkout@[^\n]*\n\s+with:\n\s+ref: \$\{\{ needs\.plan\.outputs\.sha \}\}/);
  });

  it("bundles every official and fan-made picture, and turns updates off", () => {
    const assets = all.get("assets") ?? "";
    expect(assets.indexOf("uses: ./.github/actions/pack-assets")).toBeLessThan(assets.indexOf("run: pnpm --silent assets full"));
    expect(assets).not.toMatch(/PACK_DOWNLOADS:/);
    for (const packed of ["assets/scans/", "assets/fan-made/", "src/screens/images/scan-map.ts", "src/screens/images/fan-made/bundled.ts"]) expect(assets, packed).toContain(`            ${packed}\n`);
    expect(text).not.toContain("assets thin");
    for (const name of ["android", "ios", "desktop"]) expect(all.get(name), name).toMatch(/^ {6}PICTURES: full$/m);
  });

  // A build of an older release must not replace what the next release starts from (docs/releasing.md, Caches).
  it("restores the native build caches and saves none", () => {
    expect(text).toContain("uses: actions/cache/restore@");
    expect(text).not.toMatch(/uses: actions\/cache(\/save)?@/);
  });

  it("has a timeout on every job, and downloads Electron's binary in the desktop job only", () => {
    for (const [name, body] of all) {
      expect(body, name).toMatch(/^ {4}timeout-minutes: \d+$/m);
      if (name === "desktop") expect(body).toMatch(/uses: \.\/\.github\/actions\/install\n\s+env:\n\s+ELECTRON_SKIP_BINARY_DOWNLOAD: "1"/);
      else if (/uses: \.\/\.github\/actions\/(install|pack-assets)/.test(body)) expect(body, name).toContain('ELECTRON_SKIP_BINARY_DOWNLOAD: "1"');
    }
  });

  it("publishes only when every build is there and it is no dry run", () => {
    const publish = all.get("publish") ?? "";
    expect(publish).toContain("needs: [plan, android, ios, desktop]");
    expect(publish).toContain("if: ${{ !inputs.dry_run }}");
    for (const name of ["full-android", "full-ios"]) expect(publish).toContain(`name: ${name}\n`);
    expect(publish).toContain("pattern: full-desktop-*");
    for (const [name, body] of all) if (name !== "publish") expect(body, name).not.toContain("contents: write");
  });
});

describe("release.yml and the full builds", () => {
  it("starts full.yml only when asked, after the release is out", () => {
    expect(readFileSync(path.join(GITHUB, "release.yml"), "utf8")).toMatch(/ {6}full_pictures:\n.*\n {8}type: boolean\n {8}default: false\n/);
    const start = release.get("start-full") ?? "";
    expect(start).toContain("needs: [plan, publish]");
    expect(start).toContain("inputs.full_pictures && needs.plan.result == 'success' && (inputs.dry_run || needs.publish.result == 'success')");
    expect(start).toContain("gh workflow run full.yml");
    for (const [name, body] of release) if (name !== "start-full") expect(body, name).not.toMatch(/needs:.*\bstart-full\b/);
  });

  it("makes no full build itself, and takes none of their files", () => {
    for (const name of ["android", "ios", "web", "desktop"]) expect(release.get(name), name).not.toMatch(/PICTURES|-full|full-/);
    // The usual release takes desktop-*, android and ios only; a full artifact starts with full-.
    for (const name of ["publish", "add-desktop"]) expect(release.get(name), name).toContain("pattern: desktop-*");
  });

  it("builds the native apps with the scripts full.yml runs", () => {
    for (const [name, scripts] of [["android", ["android-prepare.sh", "build-apk.sh", "verify-apk.sh"]], ["ios", ["build-ipa.sh"]]] as const) {
      for (const script of scripts) for (const from of [release, all]) expect(from.get(name), `${name} ${script}`).toContain(`run: .github/scripts/${script}`);
    }
  });
});

/** Runs a script with a `gh` that answers by the first pattern its arguments hold (an exit code of 1 for none) and writes its calls to a file. */
function run(script: string, args: string[], env: Record<string, string>, answers: Record<string, string>) {
  const dir = mkdtempSync(path.join(tmpdir(), "full-gh-"));
  mkdirSync(path.join(dir, "bin"));
  const cases = Object.entries(answers).map(([pattern, out]) => `*"${pattern}"*) printf '%s\\n' '${out}'; exit 0 ;;`);
  writeFileSync(path.join(dir, "bin/gh"), `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> "${dir}/calls"\ncase "$* " in\n${cases.join("\n")}\nesac\necho "HTTP 404" >&2; exit 1\n`);
  chmodSync(path.join(dir, "bin/gh"), 0o755);
  writeFileSync(path.join(dir, "output"), "");
  writeFileSync(path.join(dir, "calls"), "");
  const result = spawnSync("bash", [path.join(ROOT, ".github/scripts", script), ...args], {
    encoding: "utf8",
    env: { ...process.env, PATH: `${dir}/bin:${process.env.PATH ?? ""}`, GITHUB_REPOSITORY: "o/r", GITHUB_SHA: "own", GITHUB_OUTPUT: path.join(dir, "output"), RUNNER_TEMP: dir, ...env },
  });
  return { status: result.status, text: `${result.stdout}${result.stderr}`, output: readFileSync(path.join(dir, "output"), "utf8"), calls: readFileSync(path.join(dir, "calls"), "utf8"), dir };
}

describe("plan-full.sh with a fake gh", () => {
  const latest = { "releases/latest ": "v1.29.0" };
  const known = { "releases/tags/v1.29.0 ": "v1.29.0", "commits/v1.29.0 ": "abc123", "pack-full.ts?ref=abc123 ": "blob" };

  it("takes the newest release, or the one named", () => {
    for (const [TAG, answers] of [["", { ...latest, ...known }], ["v1.29.0", known]] as const) {
      const result = run("plan-full.sh", [], { TAG, DRY_RUN: "false" }, answers);
      expect(result.text).not.toContain("::error::");
      expect(result.output).toBe("tag=v1.29.0\nversion=1.29.0\nsha=abc123\n");
    }
  });

  it("builds the run's own commit on a dry run with no tag", () => {
    expect(run("plan-full.sh", [], { TAG: "", DRY_RUN: "true" }, latest).output).toBe("tag=v1.29.0\nversion=1.29.0\nsha=own\n");
  });

  it("refuses a name that is no release tag, a missing release, one with full builds, and one too old to bundle the fan-made pictures", () => {
    const refused: [string, Record<string, string>, RegExp][] = [
      ["full-v1.29.0", known, /not a release tag/],
      ["v1.29.0", {}, /no release v1\.29\.0/],
      ["v1.29.0", { ...known, "releases/tags/full-v1.29.0 ": "full-v1.29.0" }, /has its full builds/],
      ["v1.29.0", { ...known, "pack-full.ts?ref=abc123 ": undefined as never }, /is older than/],
    ];
    for (const [TAG, answers, why] of refused) {
      const result = run("plan-full.sh", [], { TAG, DRY_RUN: "false" }, Object.fromEntries(Object.entries(answers).filter(([, out]) => out !== undefined)));
      expect(result.status, String(why)).toBe(1);
      expect(result.text).toMatch(why);
      expect(result.output).toBe("");
    }
  });
});

describe("publish-full.sh with a fake gh", () => {
  const names = ["apk", "ipa", "win-x64.exe", "win-x64.zip", "mac-universal.dmg", "linux-x64.AppImage", "linux-x64.deb"].map((end) => (end.length === 3 ? `middle-earth-player-full.${end}` : `middle-earth-player-full-${end}`));

  it("makes a pre-release that is never Latest, at the release's commit, with every file and its checksum", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "full-files-"));
    for (const name of names) for (const each of [name, `${name}.sha256`]) writeFileSync(path.join(folder, each), `hash  ${name}\n`);
    writeFileSync(path.join(folder, "certificate.sha256"), "cert\n");
    const result = run("publish-full.sh", [folder], { TAG: "v1.29.0", SHA: "abc123" }, { "release create": "" });
    expect(result.status, result.text).toBe(0);
    expect(result.calls).toMatch(/^release create full-v1\.29\.0 .* --target abc123 --title v1\.29\.0 with every picture .*--prerelease --latest=false$/m);
    for (const name of names) for (const each of [name, `${name}.sha256`]) expect(result.calls.split(" "), each).toContain(each);
    expect(result.calls).not.toContain("*");
    const notes = readFileSync(path.join(result.dir, "notes.md"), "utf8");
    expect(notes).toContain("the official cards and the fan-made cards");
    expect(notes).toContain("hash  middle-earth-player-full.apk");
  });
});
