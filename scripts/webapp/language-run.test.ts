// The order of `pnpm webapp language push` (language-run.ts) over a fake bucket: what a run stores and writes, and that a lost row, a changed, unreadable or damaged manifest and a stale partial
// preparation end it with nothing written over the manifest.
import { describe, expect, it } from "vitest";

import type { PreparedFile } from "../../src/screens/images/language/files.ts";
import { DamagedManifestError, manifestHash, parseManifest } from "./language-push.ts";
import { runPush, type RunOptions } from "./language-run.ts";

const row = (key: string, digit: string): PreparedFile => ({ key, sha256: digit.repeat(64), size: 4, width: 1, height: 1 });
const there = [row("01001", "1"), row("01002", "2")];
const next = [row("01001", "1"), row("01002", "3"), row("040076", "4")];

function run(over: Partial<RunOptions> = {}, reads: (() => PreparedFile[] | null)[] = [() => there]) {
  const events: string[] = [];
  const lines: string[] = [];
  let at = 0;
  const options: RunOptions = {
    rows: { es: next, de: [] },
    bucket: "b",
    dryRun: false,
    dropRows: false,
    replaceDamaged: false,
    preparedFrom: null,
    notice: (line) => void lines.push(line),
    io: {
      list: () => Promise.resolve(new Set([`es/${"1".repeat(64)}`])),
      // Each read answers the next of `reads`, the last one again after that.
      read: () => Promise.resolve().then(() => reads[Math.min(at++, reads.length - 1)]!()),
      held: () => true,
      put: (push) => void events.push(`put ${push.key.slice(0, 4)}`),
      putManifest: (code) => void events.push(`manifest ${code}`),
    },
    ...over,
  };
  return { events, lines, done: runPush(options) };
}

const fails = async (made: ReturnType<typeof run>, message: RegExp) => {
  await expect(made.done).rejects.toThrow(message);
  return made.events;
};

const damaged = () => parseManifest("nope", "es/files.json");

describe("the language push", () => {
  it("says the rows kept, changed and added, stores what the bucket lacks, then writes the manifest", async () => {
    const made = run();
    await made.done;
    expect(made.lines).toContain("es/files.json: 1 rows kept, 1 changed, 1 added");
    expect(made.events).toEqual(["put es/3", "put es/4", "manifest es"]);
  });

  it("writes nothing in a dry run, which says the same counts", async () => {
    const made = run({ dryRun: true });
    await made.done;
    expect(made.events).toEqual([]);
    expect(made.lines).toContain("es/files.json: 1 rows kept, 1 changed, 1 added");
  });

  it("stores and writes nothing when a row would be lost or the manifest cannot be read", async () => {
    expect(await fails(run({ rows: { es: next.slice(1), de: [] } }), /lack 1 picture that es\/files.json .*01001.*--drop-rows/)).toEqual([]);
    const unreadable = () => {
      throw new Error("could not read");
    };
    expect(await fails(run({}, [unreadable]), /could not read/)).toEqual([]);
    expect(await fails(run({ replaceDamaged: true }, [unreadable]), /could not read/)).toEqual([]);
    const dropped = run({ rows: { es: next.slice(1), de: [] }, dropRows: true });
    await dropped.done;
    expect(dropped.lines).toContain("es/files.json: 0 rows kept, 1 changed, 1 added, 1 dropped");
  });

  it("does not write a manifest that changed while the pictures were stored", async () => {
    const events = await fails(run({}, [() => there, () => [...there, row("01003", "5")]]), /changed while the pictures were stored/);
    expect(events.filter((event) => event.startsWith("manifest"))).toEqual([]);
  });

  it("stops when the manifest is not the one a partial preparation was made from, unless it holds these rows already", async () => {
    expect(await fails(run({ preparedFrom: { es: manifestHash(there.slice(1)) } }), /not the manifest the lists were prepared from/)).toEqual([]);
    await run({ preparedFrom: { es: manifestHash(there) } }).done;
    await run({ preparedFrom: { es: manifestHash(there) } }, [() => next]).done;
  });

  it("stops at a damaged manifest and names the way out, which a partial preparation does not have", async () => {
    expect(damaged).toThrow(DamagedManifestError);
    expect(damaged).toThrow(/pnpm assets language.*--replace-damaged/);
    expect(await fails(run({}, [damaged]), /--replace-damaged/)).toEqual([]);
    expect(await fails(run({ replaceDamaged: true, preparedFrom: { es: "x" } }, [damaged]), /every picture prepared/)).toEqual([]);
    const replaced = run({ replaceDamaged: true }, [damaged]);
    await replaced.done;
    expect(replaced.events).toContain("manifest es");
    expect(replaced.lines).toContain("es/files.json: 0 rows kept, 0 changed, 3 added (the damaged manifest is replaced)");
  });
});
