// Runs for each test file (`setupFiles` in vitest.config.mts). A worker runs many files in one context (`isolate: false`), so a stub of `document` or `window`
// that a file makes for all its tests would reach the next file, which then fails or passes by the order of the run.
import { afterAll, vi } from "vitest";

afterAll(() => void vi.unstubAllGlobals());
