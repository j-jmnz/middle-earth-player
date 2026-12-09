// The release workflows read as text, with no YAML dependency (release-trigger.test.ts, release-accounts.test.ts).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { ROOT } from "./tracked.ts";

export const GITHUB = path.join(ROOT, ".github", "workflows");

export function workflows(dir: string): string[] {
  return readdirSync(dir).filter((name) => /\.ya?ml$/.test(name)).map((name) => path.join(dir, name));
}

/** A workflow's jobs by name: a job is the lines from its two-space key to the next one. */
export function jobs(file: string): Map<string, string> {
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

