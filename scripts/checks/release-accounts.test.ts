import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { GITHUB, jobs, workflows } from "./release-jobs.ts";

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

  it("checks its settings first and installs only when they are set, so a release with no account token waits for no install", () => {
    const names = [...accounts.matchAll(/^ {6}- (?:id|if|uses|name): .*$/gm)].map((match) => match[0]);
    expect(names[0]).toContain("id: settings");
    expect(accounts).toMatch(/- if: \$\{\{ steps\.settings\.outputs\.ready == 'true' \}\}\n\s+uses: actions\/checkout@/);
    expect(accounts).toMatch(/- if: \$\{\{ steps\.settings\.outputs\.ready == 'true' \}\}\n\s+uses: \.\/\.github\/actions\/install/);
    expect(accounts.indexOf("id: settings")).toBeLessThan(accounts.indexOf("actions/checkout@"));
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

  it("deploys the stats Worker before the account server, with the same token and gate, and fails on a placeholder only while the stats switch is on", () => {
    expect(accounts.indexOf("pnpm stats deploy")).toBeGreaterThan(0);
    expect(accounts.indexOf('pnpm stats deploy --target')).toBeLessThan(accounts.indexOf('pnpm accounts deploy --target'));
    expect(all.get("plan") ?? "").toContain("grep -qx 'export const STATS_SERVER_LIVE = true;' src/screens/stats/host.ts");
    expect(accounts).toContain('if [ "$STATS_LIVE" = true ] && [ "$target" = production ]; then flags=; fi');
    expect(accounts).toContain('pnpm stats deploy --target "$target" $flags');
    expect(accounts.match(/if: \$\{\{ steps\.settings\.outputs\.ready == 'true' && \(inputs\.dry_run \|\| steps\.gate\.outputs\.deploy == 'true'\) \}\}/g)).toHaveLength(3);
  });

  it("deploys the room server after the account server, with the same token and gate, and holds the release back on its failure only while online play is on", () => {
    expect(accounts.indexOf('pnpm accounts deploy --target')).toBeLessThan(accounts.indexOf('pnpm rooms deploy --target'));
    expect(accounts).toContain('pnpm rooms deploy --target "$target"');
    expect(accounts).not.toContain("rooms deploy --target \"$target\" $flags");
    const plan = all.get("plan") ?? "";
    expect(plan).toContain("rooms_live: ${{ steps.live.outputs.rooms }}");
    expect(plan).toContain("grep -qx 'export const ONLINE_PLAY_LIVE = true;' src/screens/account/host.ts");
    // The step is the only place that may fail without failing the job, and only while the switch is off.
    const step = /- name: Deploy the room server\n([\s\S]*?)\n\n/.exec(accounts)?.[1] ?? "";
    expect(step).toContain("continue-on-error: ${{ needs.plan.outputs.rooms_live != 'true' }}");
    expect(step).toContain("CLOUDFLARE_API_TOKEN: ${{ secrets.ACCOUNTS_CLOUDFLARE_API_TOKEN }}");
    expect(step).toContain("DEPLOY_TARGET: ${{ inputs.dry_run && 'test' || 'live' }}");
    expect(accounts.match(/continue-on-error/g)).toHaveLength(1);
    // publish needs the job to have succeeded while accounts are live, and the app's two switches are read together: online play is never on with the account server off.
    expect(/^\s*if: (.*)$/m.exec(all.get("publish") ?? "")?.[1]).toContain("needs.accounts.result == 'success'");
  });

  it("comes before the release: publish waits for it, never runs after a failed deploy, and runs without one only while the app's switch is off", () => {
    const publish = all.get("publish") ?? "";
    const cond = /^\s*if: (.*)$/m.exec(publish)?.[1] ?? "";
    expect(/^\s*needs: (.*)$/m.exec(publish)?.[1]).toContain("accounts");
    expect(cond).toContain("needs.accounts.result != 'failure'");
    expect(cond).toContain("(needs.plan.outputs.accounts_live != 'true' || needs.accounts.result == 'success')");
  });

  it("holds the public site back the same way: webapp-deploy waits for the account jobs with publish's condition, so a build with online play on never reaches ringsplayer.app without the servers", () => {
    const deploy = all.get("webapp-deploy") ?? "";
    expect(/^\s*needs: (.*)$/m.exec(deploy)?.[1]).toContain("accounts");
    const cond = /^\s*if: (.*)$/m.exec(deploy)?.[1] ?? "";
    expect(cond).toContain("!inputs.dry_run");
    expect(cond).toContain("needs.plan.outputs.webapp_cloudflare == 'true'");
    expect(cond).toContain("needs.accounts.result != 'failure'");
    expect(cond).toContain("(needs.plan.outputs.accounts_live != 'true' || needs.accounts.result == 'success')");
  });

  it("changes nothing in how the signing jobs run: no phone build or desktop build waits for it", () => {
    for (const job of ["android", "ios", "desktop", "assets", "checks"]) expect(all.get(job) ?? "", job).not.toMatch(/needs:[^\n]*accounts/);
  });
});
