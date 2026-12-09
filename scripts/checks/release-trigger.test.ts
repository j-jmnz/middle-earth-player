import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ROOT } from "./tracked.ts";

// A release is only ever started by hand (docs/agents/release-standards.md, Who releases): release.yml runs on
// workflow_dispatch alone, and no other workflow makes a tag or a GitHub release.
const GITHUB = path.join(ROOT, ".github", "workflows");

function workflows(dir: string): string[] {
  return readdirSync(dir).filter((name) => /\.ya?ml$/.test(name)).map((name) => path.join(dir, name));
}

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

// The release workflow's desktop jobs (docs/releasing.md, Jobs). Read as text, with no YAML dependency: a job is the lines from its two-space key to the next one.
function jobs(file: string): Map<string, string> {
  const lines = readFileSync(file, "utf8").split("\n");
  const out = new Map<string, string>();
  let name: string | undefined;
  let inJobs = false;
  for (const line of lines) {
    if (/^jobs:\s*$/.test(line)) inJobs = true;
    else if (inJobs && /^\S/.test(line)) inJobs = false;
    const key = inJobs ? /^ {2}([a-z][a-z0-9_-]*):\s*$/.exec(line)?.[1] : undefined;
    if (key) {
      name = key;
      out.set(name, "");
    } else if (name && inJobs) out.set(name, `${out.get(name)}${line}\n`);
  }
  return out;
}

describe("release.yml desktop jobs", () => {
  const all = jobs(path.join(GITHUB, "release.yml"));

  // publish waits on `checks` (test.yml), so a desktop job there would let a desktop failure hold back the phone builds.
  it("runs no desktop check inside the checks the phone builds wait on", () => {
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

  it("lets a failed desktop build leave the phone release alone, and still cleans up", () => {
    const publish = all.get("publish") ?? "";
    const cond = /^\s*if: (.*)$/m.exec(publish)?.[1] ?? "";
    expect(cond).toContain("!cancelled()");
    expect(cond).toContain("!inputs.dry_run");
    for (const job of ["plan", "checks", "assets", "android", "ios"]) expect(cond, job).toContain(`needs.${job}.result == 'success'`);
    expect(cond).not.toMatch(/needs\.(desktop|web)\.result == 'success'/);
    expect(publish).toContain("needs.desktop.result == 'success'");
    expect(publish).toContain("--desktop-missing");
    expect(all.get("cleanup")).toContain("if: ${{ !cancelled() && inputs.add_desktop_from_run == '' }}");
  });

  // docs/releasing.md, Add the desktop app to a release: a rerun adds the desktop files to the release it finds out, and a run
  // started with add_desktop_from_run builds nothing and adds them from that release's run.
  it("adds the desktop app to a release that went out without it", () => {
    const publish = all.get("publish") ?? "";
    expect(publish).toContain('git rev-parse --verify --quiet "refs/tags/$TAG"');
    expect(publish).toContain("run: .github/scripts/add-desktop.sh");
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
    const wait = desktop.indexOf(".github/scripts/wait-for-artifact.sh web-dist web");
    expect(wait).toBeGreaterThan(desktop.indexOf("uses: ./.github/actions/install"));
    expect(wait).toBeLessThan(desktop.indexOf("name: web-dist"));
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
    for (const [name, body] of [["desktop", all.get("desktop")], ["desktop-smoke", checks.get("desktop-smoke")], ["a11y-web", checks.get("a11y-web")]] as const) {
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

  it("checks the installers, launches the packed app and keeps every OS's files for the release", () => {
    const desktop = all.get("desktop") ?? "";
    expect(desktop).toContain("pnpm desktop pack --skip-build");
    expect(desktop).toContain("pnpm --silent desktop stage");
    expect(desktop).toContain("pnpm desktop smoke --app");
    expect(desktop).toContain("--require-bundle");
    expect(desktop).toContain("name: desktop-${{ matrix.os }}");
    const publish = all.get("publish") ?? "";
    for (const glob of ["*-win-x64.*", "*-mac-universal.*", "*-linux-x64.*"]) expect(publish).toContain(glob);
  });
});

// The web app's jobs (docs/releasing.md, Web app): built and checked beside the other builds, deployed to the public site only after a real release was made, and never in what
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

  it("builds one export, checks that export in Chromium and WebKit at the same time, and deploys the checked bytes", () => {
    // One export: no seeded copy, no seed flag, and the smoke's default folder is the one the artifact holds.
    for (const gone of ["--e2e", "web-e2e", "--require-seed"]) expect(webapp, gone).not.toContain(gone);
    expect(webapp.match(/pnpm --silent webapp build/g)).toHaveLength(1);
    expect(webapp).toContain("pnpm --silent webapp build --skip-assets --stand-in-audio\n");
    expect(webapp).toContain("pnpm webapp smoke --browser all\n");
    expect(webapp).not.toMatch(/webapp smoke[^\n]*--dir/);
    expect(webapp).toContain("pnpm exec playwright install chromium webkit");
    // The two browsers are one step (`--browser all` runs them side by side), never two steps one after the other.
    expect(webapp.match(/pnpm webapp smoke/g)).toHaveLength(2);
    expect(webapp).toMatch(/path: webapp\/build\/web\/\n/);
    // The stand-in audio is for the check only: the deploy job builds nothing and the deploy command refuses an export that holds one.
    expect(deploy).not.toContain("stand-in");
    expect(deploy).not.toContain("webapp build");
  });

  // The Ubuntu mirror once gave WebKit's 176 MB of packages at a few kB a second, and the deploy job ran its whole hour (.github/scripts/webkit-libraries.sh).
  it("installs WebKit's libraries from a cache of their packages, under a time limit, in each job that runs WebKit", () => {
    const check = readFileSync(path.join(GITHUB, "webapp-check.yml"), "utf8");
    for (const [name, body] of [["webapp", webapp], ["webapp-deploy", deploy], ["webapp-check", check]] as const) {
      expect(body, name).toMatch(/timeout-minutes: \d+\n\s+uses: \.\/\.github\/actions\/webkit-libraries\n/);
      expect(body, name).not.toMatch(/playwright install-deps|--with-deps/);
    }
    expect(webapp).toMatch(/caches: .*\$\{\{ steps\.webkit\.outputs\.key \}\}/);
    const action = readFileSync(path.join(ROOT, ".github", "actions", "webkit-libraries", "action.yml"), "utf8");
    expect(action).toContain(".github/scripts/webkit-libraries.sh /var/cache/webkit-libraries");
    expect(action.match(/path: \/var\/cache\/webkit-libraries\/\*\.deb/g)).toHaveLength(2);
    const script = readFileSync(path.join(ROOT, ".github", "scripts", "webkit-libraries.sh"), "utf8");
    expect(script).toMatch(/sudo timeout --kill-after=\d+ "\$limit" .*install-deps webkit/);
    expect(script).toContain('Acquire::Retries "3";');
    expect(readFileSync(path.join(ROOT, ".github", "scripts", "prune-caches.sh"), "utf8")).toContain(" webkit-libraries-\n");
  });

  it("loads each deployed site in both browsers at once: the test site on a dry run and the public site after the deploy", () => {
    expect(webapp).toContain('pnpm webapp smoke --url "$SITE" --browser all');
    expect(deploy).toContain("pnpm webapp smoke --url https://ringsplayer.app --browser all");
    for (const body of [webapp, deploy]) expect(body).not.toMatch(/webapp smoke[^\n]*--browser (chromium|webkit)/);
  });

  it("holds nothing back: neither web app job is in publish's needs or condition", () => {
    const publish = all.get("publish") ?? "";
    const cond = /^\s*if: (.*)$/m.exec(publish)?.[1] ?? "";
    expect(/^\s*needs: (.*)$/m.exec(publish)?.[1]).not.toMatch(/webapp/);
    expect(cond).not.toMatch(/webapp/);
    for (const job of ["android", "ios", "desktop"]) expect(all.get(job) ?? "", job).not.toMatch(/needs:[^\n]*webapp/);
  });

  it("deploys the public site only after a real release was made, and only the build that was checked", () => {
    expect(deploy).toMatch(/needs: \[plan, webapp, publish\]/);
    const cond = /^\s*if: (.*)$/m.exec(deploy)?.[1] ?? "";
    for (const part of ["!cancelled()", "!inputs.dry_run", "needs.plan.outputs.webapp_cloudflare == 'true'", "needs.webapp.result == 'success'", "needs.publish.result == 'success'"]) expect(cond, part).toContain(part);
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
    // The account server goes to production only from the branch of a real release: the dry-run input picks the test target, and the one production assignment sits under the test that names `live`.
    const accounts = jobs(path.join(GITHUB, "release.yml")).get("accounts") ?? "";
    expect(accounts).toMatch(/if \[ "\$DEPLOY_TARGET" = live \]; then target=production; fi/);
    expect(accounts.match(/target=production/g)).toHaveLength(1);
    expect(webapp).toContain("pnpm webapp deploy --target test");
    expect(webapp).toMatch(/name: Deploy to the test site\n\s+if: \$\{\{ inputs\.dry_run && needs\.plan\.outputs\.webapp_cloudflare == 'true' \}\}/);
  });

  it("deploys only the highest released version, and says so in the notes when it does not", () => {
    expect(deploy).toMatch(/git fetch --tags/);
    expect(deploy).toMatch(/id: gate[\s\S]*pnpm --silent webapp gate --tag "\$TAG"/);
    // Every step after the gate waits for its answer; the skipped branch writes the line instead.
    const steps = deploy.slice(deploy.indexOf("id: gate")).split("\n      - ").slice(1);
    for (const part of ["Install the browsers", "actions/download-artifact", "Deploy to the public site", "Check the public site in Chromium and WebKit"]) {
      const step = steps.find((text) => text.includes(part)) ?? "";
      expect(step, part).toContain("steps.gate.outputs.deploy == 'true'");
    }
    expect(deploy).toMatch(/steps\.gate\.outputs\.deploy != 'true'[\s\S]*mark-webapp\.sh skipped/);
    expect(deploy).toMatch(/success\(\) && steps\.gate\.outputs\.deploy == 'true'[\s\S]*mark-webapp\.sh ok/);
    expect(deploy).toContain("contents: write");
    expect(all.get("publish")).toContain('webapp=(--webapp)');
  });

  it("says in the release when the web app was not updated, whichever web app job failed or was cancelled", () => {
    const notes = all.get("webapp-notes") ?? "";
    const cond = /^\s*if: (.*)$/m.exec(notes)?.[1] ?? "";
    expect(notes).toMatch(/needs: \[plan, webapp, publish, webapp-deploy\]/);
    for (const part of ["always()", "!inputs.dry_run", "needs.plan.outputs.webapp_cloudflare == 'true'", "needs.publish.result == 'success'", "needs.webapp.result != 'success'", "needs.webapp-deploy.result != 'success'"]) expect(cond, part).toContain(part);
    expect(notes).toContain("mark-webapp.sh failed");
    expect(notes).toContain("contents: write");
    expect(notes).not.toMatch(/CLOUDFLARE_/);
  });

  it("keeps the not-updated line when the desktop files are added and the notes are written again", () => {
    const add = readFileSync(path.join(ROOT, ".github", "scripts", "add-desktop.sh"), "utf8");
    expect(add).toMatch(/mark-webapp\.sh keep "\$RUNNER_TEMP\/notes\.md"\n.*gh release edit "\$TAG" --notes-file "\$RUNNER_TEMP\/notes\.md"/);
    const mark = readFileSync(path.join(ROOT, ".github", "scripts", "mark-webapp.sh"), "utf8");
    expect(mark).toContain('"$1" = keep');
  });

  // The assets job reads them to list the fan-made pictures the production bucket holds (scripts/webapp/fan-made-data.ts, releaseStore).
  it("reads the Cloudflare secrets in the plan, the assets job, the account server's job, the two web app jobs and the add-desktop notes only", () => {
    const readers: string[] = [];
    for (const [name, body] of all) if (/secrets\.CLOUDFLARE_/.test(body)) readers.push(name);
    expect(readers.sort()).toEqual(["accounts", "accounts-check", "add-desktop", "assets", "plan", "webapp", "webapp-deploy"]);
    for (const file of workflows(GITHUB).filter((entry) => path.basename(entry) !== "release.yml")) expect(readFileSync(file, "utf8")).not.toContain("CLOUDFLARE_");
  });

  it("is run for the public site by release.yml alone", () => {
    for (const file of workflows(GITHUB).filter((entry) => path.basename(entry) !== "release.yml")) expect(readFileSync(file, "utf8")).not.toMatch(/webapp deploy|wrangler/);
  });
});

// The account server's jobs (docs/releasing.md, Account server): their own Cloudflare token that no other job reads, the test target on a dry run, production only on a real release and only for
// the highest released version, after the builds it ships with, and a release held back by a deploy that failed, or that did not happen while the app's switch is on.
describe("release.yml account server jobs", () => {
  const all = jobs(path.join(GITHUB, "release.yml"));
  const accounts = all.get("accounts") ?? "";
  const SECRET = "ACCOUNTS_CLOUDFLARE_API_TOKEN";

  it("reads its own token in the two account jobs and no other job or workflow names it, and the shared token is in neither", () => {
    const naming = [...all].filter(([, body]) => body.includes(SECRET)).map(([name]) => name);
    expect(naming.sort()).toEqual(["accounts", "accounts-check"]);
    for (const job of ["accounts", "accounts-check"]) expect(all.get(job) ?? "", job).not.toMatch(/secrets\.CLOUDFLARE_API_TOKEN/);
    for (const file of workflows(GITHUB).filter((entry) => path.basename(entry) !== "release.yml")) expect(readFileSync(file, "utf8")).not.toContain(SECRET);
    // The deploy step is the only one that hands the token to Wrangler, and it is not in the job's own env, so the install step never holds it.
    expect(accounts).toContain(`CLOUDFLARE_API_TOKEN: \${{ secrets.${SECRET} }}`);
    expect(accounts.split("\n").filter((line) => line.includes(SECRET)).every((line) => /^ {10}/.test(line))).toBe(true);
    expect(/^ {4}env:\n(?: {6}.*\n)+/m.exec(accounts)?.[0] ?? "").not.toContain("secrets.");
  });

  it("is gated on the checks and the builds, and reads only its token and the account id", () => {
    const cond = /^\s*if: (.*)$/m.exec(accounts)?.[1] ?? "";
    for (const part of ["!cancelled()", "needs.checks.result == 'success'"]) expect(cond, part).toContain(part);
    // Production is deployed only after the builds the release ships with succeeded: the same ones `publish` needs.
    for (const part of ["needs.assets.result == 'success'", "needs.android.result == 'success'", "needs.ios.result == 'success'"]) expect(cond, part).toContain(part);
    const needs = /^\s*needs: (.*)$/m.exec(accounts)?.[1] ?? "";
    for (const job of ["plan", "accounts-check", "checks", "assets", "android", "ios"]) expect(needs, job).toContain(job);
    expect([...new Set([...accounts.matchAll(/secrets\.([A-Z_]+)/g)].map((match) => match[1]))].sort()).toEqual(["ACCOUNTS_CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"]);
    expect(accounts).toContain("permissions:\n      contents: read");
  });

  it("deploys the test target on a dry run, production on a real release after the version gate, and skips a placeholder only while the app's switch is off", () => {
    expect(accounts).toContain("DEPLOY_TARGET: ${{ inputs.dry_run && 'test' || 'live' }}");
    expect(accounts).toContain('pnpm accounts deploy --target "$target" $flags');
    expect(accounts).toContain('if [ "$LIVE" = true ] && [ "$target" = production ]; then flags=; fi');
    expect(accounts).toMatch(/id: gate\n\s+name: [^\n]*\n\s+if: \$\{\{ !inputs\.dry_run && steps\.settings\.outputs\.ready == 'true' \}\}\n[\s\S]*webapp gate --tag "\$TAG" --subject "The account server"/);
    expect(accounts).toContain("if: ${{ steps.settings.outputs.ready == 'true' && (inputs.dry_run || steps.gate.outputs.deploy == 'true') }}");
  });

  it("fails a real release early when the app's switch is on and the account secrets are not set", () => {
    const plan = all.get("plan") ?? "";
    expect(plan).toContain("accounts_live: ${{ steps.live.outputs.live }}");
    expect(plan).toContain("grep -qx 'export const ACCOUNT_SERVER_LIVE = true;' src/screens/account/host.ts");
    const check = all.get("accounts-check") ?? "";
    expect(check).toMatch(/needs: plan\n/);
    expect(/^\s*if: (.*)$/m.exec(check)?.[1] ?? "").toContain("!inputs.dry_run && needs.plan.outputs.accounts_live == 'true'");
    expect(check).toMatch(/-z "\$ACCOUNTS_TOKEN" \] \|\| \[ -z "\$ACCOUNT_ID" \][\s\S]*exit 1/);
    // The deploy job fails too, where the secrets are missing, instead of skipping.
    expect(accounts).toMatch(/\[ "\$LIVE" = true \] && \[ "\$DRY_RUN" != true \][\s\S]*exit 1/);
  });

  it("comes before the release: publish waits for it, never runs after a failed deploy, and runs without one only while the app's switch is off", () => {
    const publish = all.get("publish") ?? "";
    const cond = /^\s*if: (.*)$/m.exec(publish)?.[1] ?? "";
    expect(/^\s*needs: (.*)$/m.exec(publish)?.[1]).toContain("accounts");
    expect(cond).toContain("needs.accounts.result != 'failure'");
    expect(cond).toContain("(needs.plan.outputs.accounts_live != 'true' || needs.accounts.result == 'success')");
  });

  it("changes nothing in how the signing jobs run: no phone build or desktop build waits for it", () => {
    for (const job of ["android", "ios", "desktop", "assets", "checks"]) expect(all.get(job) ?? "", job).not.toMatch(/needs:[^\n]*accounts/);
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

// The web app check (docs/releasing.md, Web app): the release's `webapp` job up to its smoke, started by hand on any branch. It deploys nothing and holds no deploy secret, and it follows the same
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

  it("does what the release's webapp job does up to its smoke, from the packed assets of its own run", () => {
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
