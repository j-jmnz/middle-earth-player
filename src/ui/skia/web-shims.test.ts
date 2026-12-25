// The web shims (web-shims.ts): the one runtime effect the app compiles is the burn's, which the web does without; a deferred dispose frees once.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

import { deferDispose, holdImages, IMAGE_FREE_MS } from "./image-free.ts";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !name.endsWith(".test.ts") ? [path] : [];
  });
}

describe("web shims", () => {
  test("the burn is the only caller of RuntimeEffect.Make, so the web may compile none", () => {
    const callers = sources("src")
      .filter((path) => readFileSync(path, "utf8").includes("RuntimeEffect.Make("))
      .map((path) => path.replaceAll("\\", "/"));
    expect(callers).toEqual(["src/play/spotlight/burn.native.tsx"]);
  });

  test("a disposed image is freed once, two frames after the delay, however long the frames stop", () => {
    const timers: [() => void, number][] = [];
    const frames: (() => void)[] = [];
    let freed = 0;
    const image = {
      [Symbol.dispose]() {
        freed += 1;
      },
    };
    const waiting = new WeakSet<object>();
    const wait = (callback: () => void, ms: number) => timers.push([callback, ms]);
    const nextFrame = (callback: () => void) => frames.push(callback);
    deferDispose(wait, nextFrame, image, waiting);
    deferDispose(wait, nextFrame, image, waiting);
    expect(timers).toHaveLength(1);
    expect(timers[0]?.[1]).toBe(IMAGE_FREE_MS);
    // The delay is over while no frame runs (a hidden window): the old scene may still draw the image, so it is kept.
    timers[0]?.[0]();
    expect(freed).toBe(0);
    // The first frame back may still draw the old scene before it is replaced.
    frames.shift()?.();
    expect(freed).toBe(0);
    frames.shift()?.();
    expect(freed).toBe(1);
    expect(frames).toHaveLength(0);
  });

  test("an image a second canvas holds is freed only after its last release, and after the same wait", () => {
    const steps: (() => void)[] = [];
    let freed = 0;
    const image = {
      [Symbol.dispose]() {
        freed += 1;
      },
    };
    const queue = (callback: () => void) => steps.push(callback);
    // The timer and its two frames.
    const runWait = () => {
      for (let i = 0; i < 3; i++) steps.shift()?.();
    };
    const releaseFirst = holdImages([image]);
    const releaseLast = holdImages([image]);
    deferDispose(queue, queue, image, new WeakSet());
    runWait();
    expect(freed).toBe(0);
    releaseFirst();
    expect(steps).toHaveLength(0);
    releaseLast();
    expect(freed).toBe(0);
    runWait();
    expect(freed).toBe(1);
    expect(steps).toHaveLength(0);
  });

  test("an image let go during the wait is freed only after a whole new wait", () => {
    const steps: (() => void)[] = [];
    let freed = 0;
    const image = {
      [Symbol.dispose]() {
        freed += 1;
      },
    };
    const queue = (callback: () => void) => steps.push(callback);
    const release = holdImages([image]);
    deferDispose(queue, queue, image, new WeakSet());
    // The timer and the first frame, then the release, then the second frame.
    steps.shift()?.();
    steps.shift()?.();
    release();
    steps.shift()?.();
    expect(freed).toBe(0);
    for (let i = 0; i < 3; i++) steps.shift()?.();
    expect(freed).toBe(1);
    expect(steps).toHaveLength(0);
  });
});
