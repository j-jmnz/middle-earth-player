import { GOLDEN_FILES } from "./test-sequencer.ts";

/** The test files that play whole games: the goldens, both smokes, the fixtures and the Nightmare games. Globs from the repository root. */
export const GAME_FILES: readonly string[] = [
  GOLDEN_FILES,
  "src/campaign/starter/golden.test.ts",
  "scripts/card-smoke/suite-*.test.ts",
  "scripts/card-smoke/encounter-sweep-*.test.ts",
  "src/campaign/fixtures.test.ts",
  "src/campaign/fixtures-standalone-*.test.ts",
  "src/campaign/nightmare-games*.test.ts",
];

// One pattern for all the globs, whose only wildcard is `*` within a name: the input hash asks this of every file in the repository, and `path.matchesGlob` compiles its glob on each call.
const GAME = new RegExp(`^(?:${GAME_FILES.map((glob) => glob.replace(/[.]/g, "\\.").replace(/[*]/g, "[^/]*")).join("|")})$`);

/** Whether a repository path (`/` separators) is a game file. */
export const isGameFile = (file: string): boolean => GAME.test(file);
