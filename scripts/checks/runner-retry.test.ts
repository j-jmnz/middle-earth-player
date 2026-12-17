import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { GITHUB } from "./release-jobs.ts";
import { ROOT } from "./tracked.ts";

// docs/releasing.md, Waiting for a runner: a job GitHub cancelled for want of a runner is re-run until it gets one, and a
// real failure is never re-run.
describe("runner-retry.yml", () => {
  const workflow = readFileSync(path.join(GITHUB, "runner-retry.yml"), "utf8");

  it("watches every workflow with a macOS job, and can start itself again", () => {
    const names = /workflows: \[([^\]]*)\]/.exec(workflow)?.[1]?.split(",").map((name) => name.trim()) ?? [];
    for (const file of ["release.yml", "showcase.yml"]) {
      const text = readFileSync(path.join(GITHUB, file), "utf8");
      expect(text, file).toMatch(/runs-on: (macos-|xcode-)/);
      expect(names).toContain(/^name: (.*)$/m.exec(text)?.[1]);
    }
    expect(workflow).toContain("workflow_dispatch:");
    expect(workflow).toContain("actions: write");
    expect(workflow).toContain("run: .github/scripts/rerun-without-runner.sh \"$RUN\"");
  });

  it("keeps the artifacts a re-run build waits for a week", () => {
    const release = readFileSync(path.join(GITHUB, "release.yml"), "utf8");
    // The web job names its upload for its leg: web-dist, or full-web-dist with full_pictures (docs/releasing.md, Full builds).
    for (const name of ["assets", "${{ matrix.variant == 'full' && 'full-web-dist' || 'web-dist' }}", "webapp-dist"]) {
      const at = release.indexOf(`name: ${name}\n`);
      expect(at, name).toBeGreaterThan(0);
      expect(/retention-days: (\d+)/.exec(release.slice(at))?.[1], name).toBe("7");
    }
  });
});

describe("rerun-without-runner.sh with a fake gh", () => {
  const script = path.join(ROOT, ".github", "scripts", "rerun-without-runner.sh");
  const NONE = "The job was not acquired by Runner of type hosted even after multiple attempts";

  /** Runs the script with a `gh` that prints replies[n] (and exits with its code) on call n, the last reply for every later call; `calls` are the argument lines it got. */
  function run(replies: { out: string; code?: number }[], limit = 3600) {
    const dir = mkdtempSync(path.join(tmpdir(), "fake-gh-"));
    const bin = path.join(dir, "bin");
    mkdirSync(bin);
    const fake = path.join(bin, "gh");
    const quote = (text: string) => `'${text.replaceAll("'", "'\\''")}'`;
    const lines = replies.map(({ out, code }, i) => `${i}) printf '%s\\n' ${quote(out)}; exit ${code ?? 0} ;;`);
    const last = replies[replies.length - 1]!;
    writeFileSync(
      fake,
      `#!/usr/bin/env bash\necho "$*" >> "${dir}/calls"\nn=$(cat "${dir}/n" 2>/dev/null || echo 0)\necho $((n + 1)) > "${dir}/n"\ncase $n in\n${lines.join("\n")}\n*) printf '%s\\n' ${quote(last.out)}; exit ${last.code ?? 0} ;;\nesac\n`,
    );
    chmodSync(fake, 0o755);
    const result = spawnSync("bash", [script, "42"], {
      encoding: "utf8",
      env: { ...process.env, PATH: `${bin}:${process.env.PATH ?? ""}`, GITHUB_REPOSITORY: "o/r", GITHUB_REF_NAME: "main", RETRY_POLL: "0", RETRY_LIMIT: String(limit) },
    });
    const callsFile = path.join(dir, "calls");
    const calls = existsSync(callsFile) ? readFileSync(callsFile, "utf8").trim().split("\n") : [];
    return { status: result.status, text: `${result.stdout}${result.stderr}`, calls };
  }
  const reruns = (calls: string[]) => calls.filter((call) => call.includes("rerun-failed-jobs")).length;

  it("re-runs a job that got no runner, waits for the new attempt and ends when the run passes", () => {
    // Calls: run (attempt 1 done), its jobs (one with no runner), the annotations, the re-run, run (in progress), run (passed).
    const result = run([{ out: "completed cancelled 1" }, { out: "7 cancelled 0 0" }, { out: NONE }, { out: "" }, { out: "in_progress - 2" }, { out: "completed success 2" }]);
    expect(result.status).toBe(0);
    expect(reruns(result.calls)).toBe(1);
    expect(result.calls[1]).toContain("attempts/1/jobs");
    expect(result.text).toContain("passed on attempt 2 after 1 re-runs");
  });

  it("re-runs again when the next attempt also gets no runner", () => {
    const result = run([
      { out: "completed failure 1" },
      { out: "7 cancelled 0 0" },
      { out: NONE },
      { out: "" },
      { out: "completed failure 2" },
      { out: "8 cancelled 0 0" },
      { out: NONE },
      { out: "" },
      { out: "completed success 3" },
    ]);
    expect(result.status).toBe(0);
    expect(reruns(result.calls)).toBe(2);
  });

  it("re-runs nothing when another job failed", () => {
    const result = run([{ out: "completed failure 1" }, { out: "7 cancelled 0 0\n9 failure 12 1" }, { out: NONE }]);
    expect(result.status).toBe(0);
    expect(reruns(result.calls)).toBe(0);
    expect(result.text).toContain("1 job(s) that failed or were cancelled with a runner");
  });

  it("re-runs nothing for a run a person cancelled before a runner took the job", () => {
    const result = run([{ out: "completed cancelled 1" }, { out: "7 cancelled 0 0" }, { out: "" }]);
    expect(result.status).toBe(0);
    expect(reruns(result.calls)).toBe(0);
  });

  it("goes on after a failed call and a cut answer", () => {
    const result = run([{ out: "", code: 1 }, { out: "completed" }, { out: "completed success 1" }]);
    expect(result.status).toBe(0);
    expect(result.text.match(/asking again/g)).toHaveLength(2);
  });

  it("fails with a clear error after ten bad answers in a row", () => {
    const result = run([{ out: "", code: 1 }]);
    expect(result.status).toBe(1);
    expect(result.text).toContain("10 bad answers in a row");
  });

  it("starts the workflow again for the same run at its time limit", () => {
    const result = run([{ out: "" }], 0);
    expect(result.status).toBe(0);
    expect(result.calls).toEqual(["api -X POST repos/o/r/actions/workflows/runner-retry.yml/dispatches -f ref=main -f inputs[run_id]=42"]);
  });
});
