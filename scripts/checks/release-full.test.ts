// release.yml's full builds, read as text (release-jobs.ts).
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { GITHUB, jobs } from "./release-jobs.ts";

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
