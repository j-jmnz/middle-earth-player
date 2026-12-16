import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { GITHUB, jobs, workflows } from "./release-jobs.ts";
import { ROOT } from "./tracked.ts";

// A release is only ever started by hand (docs/agents/release-standards.md, Who releases): release.yml runs on
// workflow_dispatch alone, and no other workflow makes a tag or a GitHub release.
/** The event names under a workflow's top-level `on:` block (the keys indented one level below it). */
function triggers(file: string): string[] {
  const lines = readFileSync(file, "utf8").split("\n");
  const start = lines.findIndex((line) => /^on:\s*$/.test(line));
  if (start < 0) return [];
  const block = lines.slice(start + 1);
  const end = block.findIndex((line) => /^\S/.test(line));
  return (end < 0 ? block : block.slice(0, end)).flatMap((line) => /^ {2}([a-z_]+):/.exec(line)?.[1] ?? []);
}

describe("release trigger", () => {
  it("starts release.yml by hand only", () => {
    expect(triggers(path.join(GITHUB, "release.yml"))).toEqual(["workflow_dispatch"]);
  });

  it("makes tags and GitHub releases only in release.yml", () => {
    const others = workflows(GITHUB).filter((file) => path.basename(file) !== "release.yml");
    const releasing = others.filter((file) => /gh release|git tag|git push[^\n]*--tags|action-gh-release/.test(readFileSync(file, "utf8")));
    expect(releasing.map((file) => path.basename(file))).toEqual([]);
  });
});

describe("release.yml desktop jobs", () => {
  const all = jobs(path.join(GITHUB, "release.yml"));

  // The release's desktop legs launch the packed app themselves, so `checks` (test.yml) runs no desktop check of its own.
  it("runs no desktop check inside the checks the release runs", () => {
    const checks = jobs(path.join(GITHUB, "test.yml"));
    expect(all.get("checks")).toContain("uses: ./.github/workflows/test.yml");
    expect(all.get("publish")).toContain("needs.checks.result == 'success'");
    for (const [name, body] of checks) if (/desktop/.test(name)) expect(body, name).toMatch(/^ {4}if: github\.event_name != 'workflow_dispatch'$/m);
  });

  it("has the web export, the three-OS desktop build and a publish that waits for it", () => {
    expect([...all.keys()]).toEqual(expect.arrayContaining(["plan", "checks", "assets", "android", "ios", "web", "desktop", "cleanup", "publish"]));
    expect(all.get("desktop")).toMatch(/needs: \[plan\]/);
    for (const os of ["ubuntu-latest", "macos-latest", "windows-latest"]) expect(all.get("desktop")).toContain(os);
    expect(all.get("publish")).toMatch(/needs: \[[^\]]*\bdesktop\b/);
    expect(all.get("cleanup")).toMatch(/needs: \[[^\]]*\bdesktop\b/);
    expect(all.get("publish")).toContain("pattern: desktop-*");
  });

  // docs/agents/release-standards.md, Tags and releases: nothing is released until every client is green.
  it("releases only when every client built and passed its checks, and still cleans up after a failure", () => {
    const publish = all.get("publish") ?? "";
    const cond = /^\s*if: (.*)$/m.exec(publish)?.[1] ?? "";
    expect(cond).toContain("!cancelled()");
    expect(cond).toContain("!inputs.dry_run");
    for (const job of ["plan", "checks", "assets", "android", "ios", "web", "desktop", "webapp"]) {
      expect(publish, job).toMatch(new RegExp(`needs: \\[[^\\]]*\\b${job}\\b`));
      expect(cond, job).toContain(`needs.${job}.result == 'success'`);
    }
    expect(publish).not.toContain("--desktop-missing");
    expect(all.get("cleanup")).toContain("if: ${{ !cancelled() && inputs.add_desktop_from_run == '' }}");
  });

  // docs/releasing.md, Add the desktop app to a release: a run started with add_desktop_from_run builds nothing and adds the
  // desktop files from that release's run.
  it("adds the desktop app to a release that went out without it", () => {
    expect(all.get("plan")).toContain("if: ${{ inputs.add_desktop_from_run == '' }}");
    const add = all.get("add-desktop") ?? "";
    expect(add).toContain("if: ${{ inputs.add_desktop_from_run != '' }}");
    expect(add).toContain("run-id: ${{ inputs.add_desktop_from_run }}");
    expect(add).toContain("run: .github/scripts/add-desktop.sh");
    expect(add).not.toMatch(/\bneeds:/);
  });

  it("starts the web export beside the assets job and waits for it, as the native builds do", () => {
    for (const job of ["web", "android", "ios"]) expect(all.get(job), job).toContain(".github/scripts/wait-for-artifact.sh assets assets");
    expect(all.get("web")).toMatch(/needs: \[plan\]/);
  });

  // The desktop legs install and fetch Electron while the web job exports, and wait for web-dist only before they pack.
  it("starts the desktop legs beside the web export and waits for it before the download", () => {
    const desktop = all.get("desktop") ?? "";
    const wait = desktop.indexOf('.github/scripts/wait-for-artifact.sh "$WEB_ARTIFACT" "$WEB_JOB"');
    expect(wait).toBeGreaterThan(desktop.indexOf("uses: ./.github/actions/install"));
    expect(wait).toBeLessThan(desktop.indexOf("name: ${{ env.WEB_ARTIFACT }}"));
    expect(desktop).toContain("WEB_ARTIFACT: ${{ matrix.variant == 'full' && 'full-web-dist' || 'web-dist' }}");
    expect(desktop).toContain("actions: read");
  });

  // docs/releasing.md, Troubleshooting: a stuck install fails after ten minutes and can be run again, and on a desktop leg Electron's download is a step with a limit of its own.
  it("limits the install, and the Electron download of a desktop leg", () => {
    const action = readFileSync(path.join(ROOT, ".github", "actions", "install", "action.yml"), "utf8");
    expect(action).toContain("run: node .github/scripts/with-timeout.mjs 10 pnpm install --frozen-lockfile");
    expect(action.match(/pnpm install/g)).toHaveLength(1);
    expect(readFileSync(path.join(GITHUB, "release.yml"), "utf8")).not.toContain("pnpm install");
    const desktop = all.get("desktop") ?? "";
    expect(desktop).toMatch(/uses: \.\/\.github\/actions\/install\n\s+env:\n\s+ELECTRON_SKIP_BINARY_DOWNLOAD: "1"/);
    expect(desktop).toMatch(/name: Fetch the Electron binary\n\s+timeout-minutes: 10\n\s+run: node node_modules\/electron\/install\.js/);
  });

  // GitHub lists an artifact before it can be downloaded: the wait script lets it settle between seeing the artifact and returning, so no job downloads in the same second.
  it("lets an artifact settle after the wait script first sees it", () => {
    const script = readFileSync(path.join(ROOT, ".github", "scripts", "wait-for-artifact.sh"), "utf8");
    expect(script).toMatch(/SETTLE=\$\{WAIT_SETTLE:-[1-9][0-9]*\}\n/);
    expect(script).toMatch(/"\$answer" -gt 0 \]; then\n\s+sleep "\$SETTLE"\n\s+echo "\$artifact ready/);
  });

  // A desktop leg died on one empty answer of GitHub's API: a bad answer is "not known yet", ten in a row end the wait.
  describe("wait-for-artifact.sh with a fake gh", () => {
    const script = path.join(ROOT, ".github", "scripts", "wait-for-artifact.sh");

    /** Runs the script with a `gh` that prints replies[n] (and exits with its code) on call n, the last reply for every later call. */
    function run(replies: { out: string; code?: number }[], limit = 3600) {
      const dir = mkdtempSync(path.join(tmpdir(), "fake-gh-"));
      const bin = path.join(dir, "bin");
      mkdirSync(bin);
      const fake = path.join(bin, "gh");
      const lines = replies.map(({ out, code }, i) => `${i}) printf '%s' '${out}'; exit ${code ?? 0} ;;`);
      writeFileSync(fake, `#!/usr/bin/env bash\nn=$(cat "${dir}/n" 2>/dev/null || echo 0)\necho $((n + 1)) > "${dir}/n"\ncase $n in\n${lines.join("\n")}\n*) printf '%s' '${replies[replies.length - 1]!.out}'; exit ${replies[replies.length - 1]!.code ?? 0} ;;\nesac\n`);
      chmodSync(fake, 0o755);
      const result = spawnSync("bash", [script, "web-dist", "web", String(limit)], {
        encoding: "utf8",
        env: { ...process.env, PATH: `${bin}:${process.env.PATH ?? ""}`, GITHUB_REPOSITORY: "o/r", GITHUB_RUN_ID: "1", GITHUB_RUN_ATTEMPT: "1", WAIT_POLL: "0", WAIT_SETTLE: "0" },
      });
      return { status: result.status, text: `${result.stdout}${result.stderr}` };
    }

    it("goes on after an empty answer, a failed call and a cut body, then ends when the artifact is there", () => {
      // Calls: artifacts (empty, exit 1), artifacts (garbage, exit 0), artifacts (0), job (running), artifacts (1).
      const result = run([
        { out: "", code: 1 },
        { out: "unexpected end of JSON input" },
        { out: "0" },
        { out: "" },
        { out: "1" },
      ]);
      expect(result.text).toContain("web-dist ready");
      expect(result.status).toBe(0);
      expect(result.text.match(/asking again/g)).toHaveLength(2);
    });

    it("treats text that is no conclusion on the jobs call as a bad answer", () => {
      // Calls: artifacts (0), job (garbage), artifacts (0), job (empty), artifacts (1).
      const result = run([{ out: "0" }, { out: "<html>bad gateway</html>" }, { out: "0" }, { out: "" }, { out: "1" }]);
      expect(result.status).toBe(0);
      expect(result.text.match(/asking again/g)).toHaveLength(1);
      expect(result.text).not.toContain("ended with");
    });

    it("still fails at once when the job ended without success", () => {
      const result = run([{ out: "0" }, { out: "failure" }]);
      expect(result.status).toBe(1);
      expect(result.text).toContain("The web job ended with failure");
    });

    it("fails with a clear error after ten bad answers in a row", () => {
      const result = run([{ out: "", code: 1 }]);
      expect(result.status).toBe(1);
      expect(result.text).toContain("10 bad answers in a row");
    });

    it("stops at the time limit", () => {
      const result = run([{ out: "0" }, { out: "" }], 0);
      expect(result.status).toBe(1);
      expect(result.text).toContain("No web-dist artifact after 0 minutes");
    });
  });

  // docs/releasing.md, Caches: one action names, restores and places each Metro cache, under the runner's temp folder (the
  // cache action refuses a path with `..`, so the web job's cache was never saved), and the job saves what it names.
  it("keeps each build's Metro cache through the metro-cache action", () => {
    for (const job of ["android", "ios", "web"]) {
      const body = all.get(job) ?? "";
      expect(body, job).toContain("uses: ./.github/actions/metro-cache");
      expect(body, job).toContain("path: ${{ steps.metro.outputs.path }}");
      expect(body, job).toContain("key: ${{ steps.metro.outputs.key }}");
      expect(body, job).toMatch(/caches: .*\$\{\{ steps\.metro\.outputs\.key \}\}/);
      expect(body, job).not.toContain("EXPO_METRO_CACHE");
    }
  });

  // A job that hangs must not hold the one-release-at-a-time queue for GitHub's six-hour default.
  it("gives every job a timeout", () => {
    for (const file of ["release.yml", "test.yml"]) {
      for (const [name, body] of jobs(path.join(GITHUB, file))) {
        if (/^ {4}uses: /m.test(body)) continue;
        expect(body, `${file} ${name}`).toMatch(/^ {4}timeout-minutes: \d+$/m);
      }
    }
  });

  // hashFiles reads the checked-out lockfile: with CRLF on Windows its keys missed the cleanup job's list of keys to keep.
  it("checks Windows out with LF line ends before the desktop leg names its caches", () => {
    const desktop = all.get("desktop") ?? "";
    expect(desktop.indexOf("core.autocrlf false")).toBeGreaterThan(-1);
    expect(desktop.indexOf("core.autocrlf false")).toBeLessThan(desktop.indexOf("uses: actions/checkout"));
  });

  // The runner image has Chrome's libraries and xvfb; playwright install-deps then only adds fonts, for minutes.
  it("installs the Linux browser libraries only when they are missing", () => {
    const checks = jobs(path.join(GITHUB, "test.yml"));
    for (const [name, body] of [["desktop-smoke", checks.get("desktop-smoke")], ["a11y-web", checks.get("a11y-web")]] as const) {
      expect(body, name).toContain(".github/scripts/linux-browser-deps.sh");
      expect(body, name).not.toMatch(/playwright install-deps|--with-deps/);
    }
  });

  it("downloads Electron's binary in the desktop job only", () => {
    for (const [name, body] of all) {
      // The desktop job has no job-wide skip: its install step skips it and the next step fetches it (below).
      if (name === "desktop") expect(body).not.toMatch(/^ {6}ELECTRON_SKIP_BINARY_DOWNLOAD/m);
      else if (/(uses: \.\/\.github\/actions\/(install|pack-assets)|pnpm install)/.test(body)) expect(body, name).toContain('ELECTRON_SKIP_BINARY_DOWNLOAD: "1"');
    }
  });

  // The release runs no smoke check (user instruction, 2026-12-16).
  it("checks the installers, launches nothing and keeps every OS's files for the release", () => {
    const desktop = all.get("desktop") ?? "";
    expect(desktop).toContain("pnpm desktop pack --skip-build");
    expect(desktop).toContain("pnpm --silent desktop stage");
    expect(desktop).not.toContain("desktop smoke");
    expect(desktop).toContain("name: ${{ matrix.variant == 'full' && 'full-' || '' }}desktop-${{ matrix.os }}");
    const publish = all.get("publish") ?? "";
    for (const glob of ["*-win-x64.*", "*-mac-universal.*", "*-linux-x64.*"]) expect(publish).toContain(glob);
  });
});

// The full builds (docs/releasing.md, Full builds): only when the run asks for them, beside the usual builds, which do not change, and on a pre-release of their own that no
// update path reads.
describe("release.yml full builds", () => {
  const text = readFileSync(path.join(GITHUB, "release.yml"), "utf8");
  const all = jobs(path.join(GITHUB, "release.yml"));
  const legs = `variant: \${{ fromJSON(inputs.full_pictures && '["lean","full"]' || '["lean"]') }}`;

  it("is an input that is off by default", () => {
    expect(text).toMatch(/ {6}full_pictures:\n.*\n {8}type: boolean\n {8}default: false\n/);
  });

  it("adds a full leg to each phone and desktop build only when asked, and thins only the usual one", () => {
    for (const name of ["android", "ios", "desktop"]) {
      const job = all.get(name) ?? "";
      expect(job, name).toContain(legs);
      expect(job, name).toContain("PICTURES: ${{ matrix.variant == 'full' && 'full' || '' }}");
    }
    for (const name of ["android", "ios"]) {
      expect(all.get(name), name).toMatch(/- if: matrix\.variant == 'lean'\n\s+name: Leave the downloaded pictures out of the bundle\n\s+run: pnpm --silent assets thin/);
      expect(all.get(name), name).toContain(`name: \${{ matrix.variant == 'full' && 'full-${name}' || '${name}' }}`);
    }
    const web = all.get("web") ?? "";
    expect(web).toContain(legs);
    expect(web).toContain("name: ${{ matrix.variant == 'full' && 'web-full' || 'web' }}");
    expect(web).toMatch(/- if: matrix\.variant == 'lean'\n\s+name: Leave the downloaded pictures out of the bundle\n\s+run: pnpm --silent assets thin/);
    expect(web).toContain("name: ${{ matrix.variant == 'full' && 'full-web-dist' || 'web-dist' }}");
    expect(all.get("desktop")).toContain("WEB_JOB: ${{ matrix.variant == 'full' && 'web-full' || 'web' }}");
  });

  it("never lets a full leg hold the release", () => {
    for (const name of ["android", "ios", "web", "desktop"]) expect(all.get(name), name).toContain("continue-on-error: ${{ matrix.variant == 'full' }}");
  });

  it("keeps the full files off the release and its update paths", () => {
    // The usual release takes desktop-*, android and ios only; a full artifact starts with full-.
    expect(all.get("publish")).toContain("pattern: desktop-*");
    expect(all.get("add-desktop")).toContain("pattern: desktop-*");
    expect(all.get("updates")).not.toContain("full");
    const full = all.get("publish-full") ?? "";
    expect(full).toContain("inputs.full_pictures && needs.publish.result == 'success'");
    expect(full).toContain("!inputs.dry_run");
    expect(full).toMatch(/gh release create "full-\$TAG" [^\n]*\n.*--prerelease --latest=false/);
  });
});

// The web app's jobs (docs/releasing.md, Web app): built beside the other builds, deployed to the public site only after a real release was made, and never in what
// holds back the APK and the IPA.
describe("release.yml web app jobs", () => {
  const all = jobs(path.join(GITHUB, "release.yml"));
  const webapp = all.get("webapp") ?? "";
  const deploy = all.get("webapp-deploy") ?? "";

  it("builds beside the assets job and waits for it, like the other builds", () => {
    expect(webapp).toMatch(/needs: \[plan\]/);
    expect(webapp).toContain(".github/scripts/wait-for-artifact.sh assets assets");
    expect(webapp).toContain("uses: ./.github/actions/metro-cache");
    expect(webapp).toMatch(/caches: .*\$\{\{ steps\.metro\.outputs\.key \}\}/);
    expect(all.get("cleanup")).toMatch(/needs: \[[^\]]*\bwebapp\b/);
    expect(all.get("cleanup")).toContain("needs.webapp.outputs.caches");
  });

  // The release runs no smoke check (user instruction, 2026-12-16): no browser, no stand-in audio, and the deploy job builds nothing.
  it("builds one export with the real audio, checks it in no browser, and deploys those bytes", () => {
    for (const gone of ["--e2e", "web-e2e", "--require-seed"]) expect(webapp, gone).not.toContain(gone);
    expect(webapp.match(/pnpm --silent webapp build/g)).toHaveLength(1);
    expect(webapp).toContain("pnpm --silent webapp build --skip-assets\n");
    expect(webapp).toMatch(/path: webapp\/build\/web\/\n/);
    for (const body of [webapp, deploy]) {
      for (const gone of ["smoke", "stand-in", "playwright install", "webkit-libraries"]) expect(body, gone).not.toContain(gone);
    }
    expect(deploy).not.toContain("webapp build");
  });

  // The Ubuntu mirror once gave WebKit's 176 MB of packages at a few kB a second, and the deploy job ran its whole hour (.github/scripts/webkit-libraries.sh).
  it("installs WebKit's libraries from a cache of their packages, under a time limit, in the job that runs WebKit", () => {
    const check = readFileSync(path.join(GITHUB, "webapp-check.yml"), "utf8");
    expect(check).toMatch(/timeout-minutes: \d+\n\s+uses: \.\/\.github\/actions\/webkit-libraries\n/);
    expect(check).not.toMatch(/playwright install-deps|--with-deps/);
    const action = readFileSync(path.join(ROOT, ".github", "actions", "webkit-libraries", "action.yml"), "utf8");
    expect(action).toContain(".github/scripts/webkit-libraries.sh /var/cache/webkit-libraries");
    expect(action.match(/path: \/var\/cache\/webkit-libraries\/\*\.deb/g)).toHaveLength(2);
    const script = readFileSync(path.join(ROOT, ".github", "scripts", "webkit-libraries.sh"), "utf8");
    expect(script).toMatch(/sudo timeout --kill-after=\d+ "\$limit" .*install-deps webkit/);
    expect(script).toContain('Acquire::Retries "3";');
    expect(readFileSync(path.join(ROOT, ".github", "scripts", "prune-caches.sh"), "utf8")).toContain(" webkit-libraries-\n");
  });

  it("holds the release for the web app's build and deploy, and no other build waits for it (user instruction, 2026-12-10)", () => {
    const publish = all.get("publish") ?? "";
    const cond = /^\s*if: (.*)$/m.exec(publish)?.[1] ?? "";
    expect(cond).toContain("needs.webapp.result == 'success'");
    expect(/^\s*needs: (.*)$/m.exec(publish)?.[1]).toMatch(/\bwebapp-deploy\b/);
    expect(/^\s*needs: (.*)$/m.exec(publish)?.[1]).not.toMatch(/webapp-notes/);
    // A failed or cancelled deploy holds the release; a skipped one (no Cloudflare secrets) does not.
    expect(cond).toContain("needs.webapp-deploy.result != 'failure'");
    expect(cond).toContain("needs.webapp-deploy.result != 'cancelled'");
    expect(cond).not.toContain("needs.webapp-deploy.result == 'success'");
    for (const job of ["android", "ios", "desktop"]) expect(all.get(job) ?? "", job).not.toMatch(/needs:[^\n]*webapp/);
  });

  it("deploys the public site before the release, after the builds publish needs and the web app, and only the build the webapp job made", () => {
    expect(deploy).toMatch(/needs: \[plan, checks, assets, android, ios, web, desktop, webapp, accounts\]/);
    expect(deploy).not.toMatch(/needs:[^\n]*\bpublish\b/);
    const cond = /^\s*if: (.*)$/m.exec(deploy)?.[1] ?? "";
    for (const part of ["!cancelled()", "!inputs.dry_run", "needs.plan.outputs.webapp_cloudflare == 'true'", "needs.webapp.result == 'success'"]) expect(cond, part).toContain(part);
    for (const job of ["plan", "checks", "assets", "android", "ios", "web", "desktop", "webapp"]) expect(cond, job).toContain(`needs.${job}.result == 'success'`);
    expect(deploy).not.toContain("needs.publish");
    expect(deploy).toContain("name: webapp-dist");
    expect(webapp).toContain("name: webapp-dist");
    expect(deploy).toContain("pnpm webapp deploy --target production");
  });

  it("deploys to a public origin in two jobs only: the site in webapp-deploy, the account server in accounts", () => {
    for (const file of workflows(GITHUB)) {
      for (const [name, body] of jobs(file)) {
        if (name === "webapp-deploy" || (name === "accounts" && path.basename(file) === "release.yml")) continue;
        const code = body.split("\n").filter((line) => !/^\s*#/.test(line)).join("\n");
        expect(code, `${path.basename(file)} ${name}`).not.toMatch(/--target production|--env production|target=production|ringsplayer\.app/);
      }
    }
    // The account server goes to production only from the branch of a real release: the dry-run input picks the test target, and the one production assignment of each of its three deploys (the stats Worker, the account server and the room server) sits under the test that names `live`.
    const accounts = jobs(path.join(GITHUB, "release.yml")).get("accounts") ?? "";
    expect(accounts).toMatch(/if \[ "\$DEPLOY_TARGET" = live \]; then target=production; fi/);
    expect(accounts.match(/target=production/g)).toHaveLength(3);
    expect(webapp).toContain("pnpm webapp deploy --target test");
    expect(webapp).toMatch(/name: Deploy to the test site\n\s+if: \$\{\{ inputs\.dry_run && needs\.plan\.outputs\.webapp_cloudflare == 'true' \}\}/);
  });

  it("deploys only the highest released version, and publish says so in the notes when it does not", () => {
    expect(deploy).toMatch(/git fetch --tags/);
    expect(deploy).toMatch(/id: gate[\s\S]*pnpm --silent webapp gate --tag "\$TAG"/);
    // Every step after the gate waits for its answer; the job's output carries it to publish.
    const steps = deploy.slice(deploy.indexOf("id: gate")).split("\n      - ").slice(1);
    for (const part of ["actions/download-artifact", "Deploy to the public site"]) {
      const step = steps.find((text) => text.includes(part)) ?? "";
      expect(step, part).toContain("steps.gate.outputs.deploy == 'true'");
    }
    expect(deploy).toMatch(/outputs:\n\s+deployed: \$\{\{ steps\.gate\.outputs\.deploy \}\}/);
    expect(deploy).not.toContain("mark-webapp");
    expect(deploy).not.toContain("contents: write");
    const publish = all.get("publish") ?? "";
    expect(publish).toContain('webapp=(--webapp)');
    expect(publish).toMatch(/if: \$\{\{ needs\.webapp-deploy\.outputs\.deployed == 'false' \}\}[\s\S]*mark-webapp\.sh skipped/);
    // The line goes on after the release exists.
    expect(publish.indexOf("gh release create")).toBeLessThan(publish.indexOf("mark-webapp.sh skipped"));
  });

  it("has no job that marks a failed web app deploy, since a failed deploy holds the release", () => {
    expect(all.has("webapp-notes")).toBe(false);
    expect(readFileSync(path.join(ROOT, ".github", "scripts", "mark-webapp.sh"), "utf8")).not.toMatch(/failed\)|ok\)/);
  });

  // The installers carry no version in their names (docs/agents/release-standards.md, Tags and releases), so a pattern with the tag finds none of them.
  it("adds the installers by the names electron-builder gives them", () => {
    const add = readFileSync(path.join(ROOT, ".github", "scripts", "add-desktop.sh"), "utf8");
    const builder = readFileSync(path.join(ROOT, "desktop", "electron-builder.yml"), "utf8");
    const names = [...builder.matchAll(/artifactName: (\S+)\.\$\{ext\}/g)].map((m) => m[1]);
    expect(names.length).toBeGreaterThan(0);
    const globs = [...add.matchAll(/"\$OUT"\/\*-([^"\s]+)\.\*/g)].map((m) => m[1]);
    expect(globs.sort()).toEqual(["linux-x64", "mac-universal", "win-x64"]);
    for (const name of names) expect(globs.some((glob) => name.endsWith(`-${glob}`)), name).toBe(true);
  });

  it("keeps the not-updated line when the desktop files are added and the notes are written again", () => {
    const add = readFileSync(path.join(ROOT, ".github", "scripts", "add-desktop.sh"), "utf8");
    expect(add).toMatch(/mark-webapp\.sh keep "\$RUNNER_TEMP\/notes\.md"\n.*gh release edit "\$TAG" --notes-file "\$RUNNER_TEMP\/notes\.md"/);
    const mark = readFileSync(path.join(ROOT, ".github", "scripts", "mark-webapp.sh"), "utf8");
    expect(mark).toMatch(/^  keep\)/m);
  });

  // The assets job reads them to list the fan-made pictures the production bucket holds (scripts/webapp/fan-made-data.ts, releaseStore).
  it("reads the Cloudflare secrets in the plan, the assets job, the account server's job, the two web app jobs and the add-desktop notes only", () => {
    const readers: string[] = [];
    for (const [name, body] of all) if (/secrets\.CLOUDFLARE_/.test(body)) readers.push(name);
    expect(readers.sort()).toEqual(["accounts", "accounts-check", "add-desktop", "assets", "plan", "webapp", "webapp-deploy"]);
    for (const file of workflows(GITHUB).filter((entry) => path.basename(entry) !== "release.yml")) expect(readFileSync(file, "utf8")).not.toContain("CLOUDFLARE_");
  });

  // A job-level `env` is in every step, `pnpm install` and its lifecycle scripts included (docs/releasing.md, Web app). The token goes to the step that calls Cloudflare, or to the pack action's input.
  it("holds no Cloudflare token in a job's env or in an install step, only in the steps that call Cloudflare", () => {
    for (const [name, body] of all) {
      const jobEnv = /^ {4}env:\n((?: {6}.*\n)+)/m.exec(body)?.[1] ?? "";
      expect(jobEnv, name).not.toMatch(/CLOUDFLARE|secrets\.CLOUDFLARE_/);
      const steps = body.split(/\n {6}- /).slice(1);
      for (const step of steps) if (/actions\/install|pnpm install/.test(step)) expect(step, name).not.toMatch(/CLOUDFLARE/);
    }
    const pack = readFileSync(path.join(ROOT, ".github", "actions", "pack-assets", "action.yml"), "utf8");
    const parts = pack.split(/\n {4}(?:- )?(?=id:|if:|shell:|uses:)/);
    const holders = parts.filter((part) => /CLOUDFLARE_API_TOKEN: \$\{\{ inputs\./.test(part));
    expect(holders).toHaveLength(1);
    expect(holders[0]).toContain("pnpm assets --quiet");
  });

  it("is run for the public site by release.yml alone", () => {
    for (const file of workflows(GITHUB).filter((entry) => path.basename(entry) !== "release.yml")) expect(readFileSync(file, "utf8")).not.toMatch(/webapp deploy|wrangler/);
  });
});

// The signing and mirror secrets live in the `release` environment (docs/releasing.md, Release environment): a job that reads a secret names that
// environment on main and release/*, and none elsewhere, in every workflow. GITHUB_TOKEN is the run's own token, not a stored secret.
describe("workflow secrets", () => {
  const ENVIRONMENT = "    environment: ${{ (github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/heads/release/')) && 'release' || '' }}";

  it("names the release environment in every job that reads a stored secret", () => {
    const bare: string[] = [];
    let reading = 0;
    for (const file of workflows(GITHUB)) {
      for (const [name, body] of jobs(file)) {
        if (!/\bsecrets\.(?!GITHUB_TOKEN\b)[A-Za-z_]/.test(body)) continue;
        reading += 1;
        if (!body.split("\n").includes(ENVIRONMENT)) bare.push(`${path.basename(file)}: ${name}`);
      }
    }
    expect(bare).toEqual([]);
    expect(reading).toBeGreaterThan(0);
  });
});

// The web app check (docs/releasing.md, Web app): the release's `webapp` build and then the smoke the release does not run, started by hand on any branch. It deploys nothing and holds no deploy secret, and it follows the same
// rule as every workflow for the asset mirror's secrets (the `workflow secrets` test above names the environment).
describe("webapp-check.yml", () => {
  const file = path.join(GITHUB, "webapp-check.yml");
  const text = readFileSync(file, "utf8");
  const code = text.split("\n").filter((line) => !/^\s*#/.test(line)).join("\n");
  const body = jobs(file).get("check") ?? "";

  it("starts by hand only, with the three inputs, and one run per branch", () => {
    expect(triggers(file)).toEqual(["workflow_dispatch"]);
    for (const input of ["browser", "verbose", "stand_in_audio"]) expect(text, input).toMatch(new RegExp(`^ {6}${input}:$`, "m"));
    expect(text).toMatch(/options: \[all, chromium, webkit\]/);
    expect(text).toContain("group: webapp-check-${{ github.ref }}");
    expect(text).toContain("cancel-in-progress: true");
  });

  it("has the least permissions, a timeout on the job and on each long step, and one job", () => {
    expect(text).toMatch(/^permissions:\n {2}contents: read\n\n/m);
    expect(code).not.toMatch(/\bactions: |\bwrite\b/);
    expect([...jobs(file).keys()]).toEqual(["check"]);
    expect(body).toMatch(/^ {4}timeout-minutes: \d+$/m);
    for (const step of ["Pack the assets", "Install the browsers", "Export the web app", "Check the web app"]) {
      const found = body.split("\n      - ").find((part) => part.includes(`name: ${step}`)) ?? "";
      expect(found, step).toMatch(/timeout-minutes: \d+/);
    }
  });

  it("builds as the release's webapp job does and runs the smoke, from the packed assets of its own run", () => {
    expect(body).toContain("uses: ./.github/actions/pack-assets");
    expect(body).toContain("uses: ./.github/actions/metro-cache");
    expect(body).not.toMatch(/wait-for-artifact|download-artifact|pnpm install/);
    expect(body).toContain("pnpm --silent assets canvaskit pdfjs");
    expect(body).toContain('pnpm --silent webapp build "${flags[@]}"');
    expect(body).toContain("flags=(--skip-assets)");
    expect(body).toContain("--stand-in-audio");
    expect(body).toContain('pnpm webapp smoke "${flags[@]}"');
    expect(body).toContain('--artifacts "$SMOKE_OUT/failed"');
  });

  it("reads only the asset mirror's secrets and deploys nothing", () => {
    const secrets = [...code.matchAll(/\bsecrets\.([A-Za-z0-9_]+)/g)].map((found) => found[1]);
    expect(secrets.length).toBeGreaterThan(0);
    for (const name of secrets) expect(name, name).toMatch(/^R2_/);
    expect(code).not.toMatch(/CLOUDFLARE|webapp deploy|wrangler|--target|ringsplayer\.app|gh release|git tag|git push|contents: write/);
  });

  it("saves the Metro cache on main only, so a branch run adds no cache entry per commit", () => {
    expect(body).toMatch(/if: steps\.metro\.outputs\.hit != 'true' && github\.ref == 'refs\/heads\/main'\n\s+uses: actions\/cache\/save@/);
  });
});

// The update server's job (docs/releasing.md, Updates for installed apps): off until the owner sets its variable, after the release is made, and never what holds the release.
describe("release.yml update server job", () => {
  const all = jobs(path.join(GITHUB, "release.yml"));
  const updates = all.get("updates") ?? "";

  it("runs only for a real release, after it is made, and only while UPDATES_BUCKET is set", () => {
    expect(updates).toMatch(/needs: \[plan, publish\]/);
    expect(updates).toContain("!inputs.dry_run");
    expect(updates).toContain("needs.publish.result == 'success'");
    expect(updates).toContain("vars.UPDATES_BUCKET != ''");
    expect(updates).toContain("continue-on-error: true");
    expect(updates).toContain("--subject \"The update server\"");
  });

  it("holds back nothing: no other job needs it", () => {
    for (const [name, body] of all) if (name !== "updates") expect(body, name).not.toMatch(/needs:.*\bupdates\b/);
  });

  it("reads its keys in the steps that sign and copy, not in the job's env", () => {
    const jobEnv = /^ {4}env:\n((?: {6}.*\n)+)/m.exec(updates)?.[1] ?? "";
    expect(jobEnv).not.toMatch(/secrets\./);
    expect(updates).toContain("secrets.UPDATES_CODE_SIGNING_KEY");
    expect(updates).toContain("secrets.UPDATES_DESKTOP_KEY");
  });

  it("gives the phone builds the server's address from a variable, so an unset one turns the feature off", () => {
    for (const name of ["android", "ios"]) expect(all.get(name) ?? "", name).toContain("UPDATES_URL: ${{ vars.UPDATES_URL }}");
  });
});
