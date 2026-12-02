// `pnpm webapp gate --tag <tag>`: says whether a release may deploy the public site (docs/releasing.md, Web app). It may only when its tag is the highest released
// version among the repository's tags, so no older build ever replaces a newer one: a patch cut from a release branch after main shipped a higher version, and a rerun of
// an older release's deploy, both skip. It writes `deploy=true|false` to GITHUB_OUTPUT and a line to the run summary. Run after `git fetch --tags`.
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";

import { requiredFlag } from "../args.ts";
import { runScript, type Log } from "../log.ts";
import { isHighestRelease, parseTag } from "../release/version.ts";

function tagsOf(): string[] {
  const run = spawnSync("git", ["tag", "--list", "v[0-9]*.[0-9]*.[0-9]*"], { encoding: "utf8" });
  if (run.status !== 0) throw new Error(`git tag failed: ${run.stderr}`);
  return run.stdout.split("\n").filter(Boolean);
}

function main(log: Log): void {
  const tag = requiredFlag(process.argv.slice(2), "--tag");
  if (!parseTag(tag)) throw new Error(`${tag} is not a release tag`);
  const deploy = isHighestRelease(tag, tagsOf());
  const line = deploy
    ? `${tag} is the highest released version: the public site takes it.`
    : `The public site was not deployed: ${tag} is not the highest released version, and the site never takes an older one. The next release deploys.`;
  if (deploy) log.notice(line);
  else log.warn(line);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `deploy=${deploy}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
}

await runScript("webapp:gate", main);
