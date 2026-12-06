// What `pnpm webapp deploy` (deploy.ts) reads and builds around Wrangler: the pinned version, the bucket a target stores its big files in (webapp/wrangler.toml), the Wrangler commands,
// and the address of the deployed Worker from Wrangler's output file. Pure, so deploy.test.ts runs it.
import { BIG_FILES_BINDING } from "../../webapp/big-files.ts";

/**
 * The Wrangler release the deploy runs through `pnpm dlx`: exact, so a deploy never takes a new release unseen. It is not a dependency of the app: no other job installs it (its tree includes the
 * Workers runtime). A new release is tried with `pnpm webapp deploy --dry-run` first (docs/releasing.md, Web app).
 */
export const WRANGLER_VERSION = "4.170.0";

/** The two places a build goes: the test site (`workers.dev`, no `--env`) and the permanent origin. */
export type Target = "test" | "production";

/** The table of `wrangler.toml` that holds a target's R2 bindings: bindings are not inherited by an environment, so each has its own. */
const BUCKET_TABLE: Record<Target, string> = { test: "r2_buckets", production: "env.production.r2_buckets" };

/** The name of the bucket the target's R2 binding `binding` (BIG_FILES unless given) names in `wrangler.toml`, or null when the target has none. */
export function bucketOf(toml: string, target: Target, binding: string = BIG_FILES_BINDING): string | null {
  let table: string | null = null;
  let found: string | null = null;
  let boundTo: string | null = null;
  let bucket: string | null = null;
  // Each `[[r2_buckets]]` table is one binding: its two keys are read together, and the bucket of the one that names `binding` is the answer.
  const close = () => {
    if (boundTo === binding && bucket !== null) found = bucket;
    boundTo = null;
    bucket = null;
  };
  for (const line of toml.split("\n")) {
    const header = /^\s*\[\[?\s*([^\]\s]+)\s*\]\]?\s*(#.*)?$/.exec(line);
    if (header) {
      close();
      table = header[1] ?? null;
      continue;
    }
    if (table !== BUCKET_TABLE[target]) continue;
    const value = /^\s*(binding|bucket_name)\s*=\s*"([^"]*)"/.exec(line);
    if (value?.[1] === "binding") boundTo = value[2] ?? null;
    if (value?.[1] === "bucket_name") bucket = value[2] ?? null;
  }
  close();
  return found;
}

/** The arguments of `pnpm` that run Wrangler (`dlx`), then Wrangler's own. */
export function wranglerCommand(args: readonly string[]): string[] {
  return ["dlx", `wrangler@${WRANGLER_VERSION}`, ...args];
}

/** The object path Wrangler's r2 commands take: `<bucket>/<key>`. */
export const objectPath = (bucket: string, key: string): string => `${bucket}/${key}`;

/** The arguments after `wrangler` that read an object into the void: the exit code says whether it is there. `--pipe` writes it to the standard output, which the caller drops. */
export const existsArgs = (bucket: string, key: string): string[] => ["r2", "object", "get", objectPath(bucket, key), "--remote", "--pipe"];

/** The arguments after `wrangler` that store `file` under `key`. */
export const putArgs = (bucket: string, key: string, file: string, type: string): string[] => ["r2", "object", "put", objectPath(bucket, key), "--file", file, "--content-type", type, "--remote"];

/** The arguments after `wrangler` that deploy the Worker: the test site has no environment. A dry run builds and checks the configuration and deploys nothing. `config` names a configuration file other than `wrangler.toml`. */
export function deployArgs(target: Target, dryRun: boolean, config?: string): string[] {
  return ["deploy", ...(config ? ["--config", config] : []), ...(target === "production" ? ["--env", "production"] : []), ...(dryRun ? ["--dry-run"] : [])];
}

/**
 * The address a deploy went to, from Wrangler's output file (one JSON event for each line, `WRANGLER_OUTPUT_FILE_PATH`): of the last `deploy` event's targets the `workers.dev` name
 * if there is one (the test site), else the first target's host. A target may carry a note after the address ("example.com (custom domain)").
 */
export function deployedUrl(output: string): string | null {
  let url: string | null = null;
  for (const line of output.split("\n")) {
    if (!line.trim()) continue;
    try {
      const event = JSON.parse(line) as { type?: unknown; targets?: unknown };
      if (event.type !== "deploy" || !Array.isArray(event.targets)) continue;
      const targets = event.targets.filter((target): target is string => typeof target === "string");
      const named = targets.find((target) => /[a-z0-9-]+\.workers\.dev/i.test(target)) ?? targets[0];
      const host = named ? /^(?:https?:\/\/)?([^\s/]+)/i.exec(named.trim())?.[1] : undefined;
      if (host) url = `https://${host}`;
    } catch {
      // A line that is no event.
    }
  }
  return url;
}
