// The package scripts' dispatcher: `pnpm <group> <command> [args]` runs the command's steps in order, each a child
// process with the arguments after the command, and stops at the first that fails (docs/development.md, Commands).
// `pnpm <group>` alone lists the group's commands; `assets` alone runs every pack, and `test` with no command
// (or with a file filter) is a plain `vitest run`.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runScript, type Log } from "./log.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Vitest is found when a test step runs, not on import: the release workflow's plan job runs `pnpm release` without
// installing the dependencies (.github/workflows/release.yml).
const VITEST = "vitest";

/** One child process: a script under `scripts/` (or `vitest`), the node flags and leading arguments it needs, and its env. */
export type Step = { script: string; node?: string[]; args?: string[]; env?: Record<string, string> };
export type Command = { steps: Step[]; about: string };

const catalog: Step = { script: "build/catalog.ts" };
// The fixtures import their JSON as Metro and Vitest do, which Node allows only with this hook loaded before them (scripts/game/json-imports.ts).
const GAME_NODE = ["--import", "./scripts/game/json-imports.ts", "--disable-warning=ExperimentalWarning"];
// The webapp smoke makes its backup file with the app's own save writer, whose imports have no extension (scripts/webapp/node-src.ts).
const WEBAPP_NODE = ["--import", "./scripts/webapp/node-src.ts", "--disable-warning=ExperimentalWarning"];
// The temporary catalog the game is read against logs its build; only warnings reach the agent (--verbose shows the rest).
const QUIET = { LOG_LEVEL: "warn" };
const booklets: Step = { script: "build/pack-booklets.ts" };
const scans: Step = { script: "build/pack-scans.ts" };
const sounds: Step = { script: "build/pack-sounds.ts" };
const music: Step = { script: "build/pack-music.ts" };
const canvaskit: Step = { script: "build/pack-canvaskit.ts" };
const pdfjs: Step = { script: "build/pack-pdfjs.ts" };

export const GROUPS: Record<string, Record<string, Command>> = {
  assets: {
    all: { steps: [catalog, canvaskit, pdfjs, booklets, scans, sounds, music], about: "catalog, canvaskit, pdfjs, booklets, scans, sounds and music in order (`--optional` lets a pack fail)" },
    catalog: { steps: [catalog], about: "writes assets/catalog.db and src/catalog/version.ts" },
    canvaskit: { steps: [canvaskit], about: "copies CanvasKit's wasm to public/canvaskit.wasm for the web table" },
    pdfjs: { steps: [pdfjs], about: "copies pdf.js's worker and data to public/pdfjs for the web booklet reader" },
    booklets: { steps: [booklets], about: "packs the booklet PDFs into assets/booklets" },
    scans: { steps: [scans], about: "packs every card picture into assets/scans" },
    language: { steps: [{ script: "build/pack-language.ts" }], about: "prepares the Spanish and German pictures into .cache/language-prepared and writes their lists (src/screens/images/language/es.ts, de.ts); --only <source> and --codes a,b prepare those and keep the other rows of the production manifest; a release's scans pack lists the manifests with PACK_LANGUAGE=1" },
    upscale: { steps: [{ script: "build/upscale/run.ts" }], about: "spanish [--codes a,b]: upscales the Spanish originals x4 with Real-ESRGAN (onnxruntime-node), keeps a result only when OCR reads its title like the card's name, caches it in .cache/language-upscaled and writes data/raw/spanish/upscaled.json; run before pnpm assets language" },
    portraits: { steps: [{ script: "build/pack-portraits.ts" }], about: "writes contact sheets of the cropped avatar portraits of a scenario, pack or card codes to .agent/portraits (--out <folder>); read them for a text box, a border or a cut face" },
    thin: { steps: [{ script: "build/thin-map.ts" }], about: "applies the download list and the smaller scan map a pack wrote with PACK_DOWNLOADS=1: the build bundles only the pictures the site lacks and the app downloads the rest" },
    full: { steps: [{ script: "build/pack-full.ts" }], about: "adds the fan-made pictures to what pnpm assets packed, as JPEGs, for a full build: the app bundles them and downloads no picture (pnpm assets scans undoes it)" },
    sounds: { steps: [sounds], about: "packs the cut sound effects into assets/sounds (--from <folder> cuts them first from unpacked Darkest Dungeon II banks; --check reads when each packed file is heard)" },
    music: { steps: [music], about: "packs the music loops into assets/music (--from <folder> cuts them first from the tracks of the score; --longer <factor> finds longer loops first)" },
    "share-assets": { steps: [{ script: "build/share-assets.ts" }], about: "writes the glyph advances of the share card's four typefaces (src/campaign/feats/share/advances.generated.ts) and the bot's badge imports (discord/card-badges.generated.ts)" },
    avatars: { steps: [{ script: "build/pack-avatars.ts" }], about: "cuts the four avatar frames from a 2 x 2 sheet (--from <sheet.png>), packs them into assets/images/avatars and writes their openings to src/ui/art/avatar-frames.ts; without --from it measures the packed masters again" },
    "feats-baked": { steps: [{ script: "build/pack-feats.ts" }], about: "writes the bone-edged and grey pictures of the feats into assets/images/feats/edge and grey, and the map src/screens/feats/files.generated.ts" },
    capture: { steps: [{ script: "showcase/capture.ts" }], about: "takes the README showcase's captures on the iOS simulators (--app <App.app>, macOS)" },
    showcase: { steps: [{ script: "showcase/build.ts" }], about: "turns the captures into the README's images, GIFs and contact sheet" },
    banner: { steps: [{ script: "showcase/banner.ts" }], about: "draws the README's banner in both themes into .github/readme" },
    "readme-art": { steps: [{ script: "showcase/readme-art.ts" }], about: "draws the README's tagline and download buttons into .github/readme" },
  },
  data: {
    sync: { steps: [{ script: "data/sync.ts" }], about: "refreshes data/raw and .cache (the only networked command)" },
    mirror: { steps: [{ script: "data/mirror/run.ts" }], about: "push uploads .cache's pinned files to the R2 asset mirror (--fetch downloads the ones .cache lacks first), pull fills .cache from it ([source...]; needs the R2_* variables)" },
    build: { steps: [{ script: "data/build.ts" }], about: "builds data/ and the generated code from data/raw, offline" },
    check: { steps: [{ script: "data/check.ts" }], about: "rebuilds into a temporary directory and fails on any difference" },
    "ledger-seed": { steps: [{ script: "data/ledger-seed.ts" }], about: "writes a scenario's missing ledger entries from the source text, readBy empty (<scenario-id> [--nightmare] for its Nightmare deck)" },
    query: { steps: [{ script: "data/query.ts", node: ["--disable-warning=ExperimentalWarning"] }], about: "runs SQL over cards, scenario_cards and rules" },
  },
  effects: {
    draft: { steps: [{ script: "data/effects/draft.ts" }], about: "writes .agent/drafts for printed lines no record owns" },
    render: { steps: [{ script: "data/effects/render.ts" }], about: "prints each card's lines with its records in plain English" },
    open: { steps: [{ script: "data/effects/open.ts" }], about: "rewrites src/effects/open-lines.ts" },
    reach: { steps: [{ script: "data/effects/reach.ts" }], about: "the cards whose render or records differ from <base-ref>, by card with the printed line (it cannot see a change in engine code that no record shows)" },
  },
  feats: {
    render: { steps: [{ script: "feats/render.ts" }], about: "prints each feat's condition as English beside its description, DRIFT where they differ ([feat-id | tier ...])" },
  },
  scenario: {
    new: { steps: [{ script: "tools/scenario-new.ts" }], about: "writes and registers a scenario's skeleton files (--dry-run first)" },
    pack: { steps: [{ script: "tools/author-pack.ts" }], about: "writes .agent/pack/<id>.md, the scenario author's context" },
    tests: { steps: [{ script: "tools/scenario-tests.ts" }], about: "after Build, writes a failing row stub in the scenario's spec.test.ts for each record no test names (<scenario-id> --dry-run first)" },
    words: { steps: [{ script: "tools/scenario-words.ts", node: GAME_NODE }], about: "after Tests, lists what the Words task owes a scenario (each Pick and Choose with its asks entry and the rule it breaks, the Table step rows); --write stubs the missing entries (<scenario-id> --dry-run first)" },
    fixtures: { steps: [{ script: "e2e/fixtures.ts" }], about: "rewrites the save fixtures in src/campaign/fixtures" },
    time: { steps: [{ script: "tools/scenario-time.ts" }], about: "<scenario-id> <task> start|wait|resume|end records a task's time in .agent/handoff/<id>.times.json; <scenario-id> alone prints the Measure line's minutes" },
    measures: { steps: [{ script: "tools/scenario-measures.ts" }], about: "<scenario-id...> reads each scenario's `Pipeline measure:` line from the history and prints the tasks' wait/writing minutes side by side" },
  },
  test: {
    all: { steps: [{ script: VITEST, args: ["run"] }], about: "vitest run (any arguments go to vitest; --all-games plays the game files whose inputs did not change since a green run)" },
    cost: { steps: [{ script: "tools/test-cost.ts", env: { TEST_ALL_GAMES: "1" } }], about: "vitest run with the cost reporter: the wall time, the CPU-seconds of each group of files and the 20 slowest files; writes .cache/test-times.json on a run with no filter ([file...] [vitest args])" },
    fast: { steps: [{ script: VITEST, args: ["run"], env: { VITEST_FAST: "1" } }], about: "vitest run without the slow files" },
    changed: { steps: [{ script: VITEST, args: ["run", "--changed"] }], about: "the tests that import a file changed since the last commit" },
    lines: { steps: [{ script: "tools/test-lines.ts", env: { TEST_ALL_GAMES: "1" } }], about: "only the tests that name the lines of the records that changed since <base-ref>, or of <code,...> (--list shows the choice)" },
    scenario: { steps: [{ script: "tools/test-scenario.ts", env: { TEST_ALL_GAMES: "1" } }], about: "one scenario's tests, goldens, checks and smokes" },
    reached: { steps: [{ script: "tools/test-reached.ts", node: ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "--disable-warning=ExperimentalWarning"], env: { VITE_CONFIG_NATIVE_IGNORE_WARNING: "true", TEST_ALL_GAMES: "1" } }], about: "what a change can break: the tests that import a changed file or name a moved record, the goldens and smokes of the scenarios that deal its cards, all games for engine code; prints its plan and what it did not run ([<base-ref>] --committed --list)" },
    pins: { steps: [{ script: "tools/test-pins.ts", env: { TEST_ALL_GAMES: "1" } }], about: "lists the pins in test/harness/golden-pins.ts that no test or seed finder reads" },
    smoke: { steps: [{ script: "card-smoke/run.ts" }], about: "plays seeded games with player cards' records" },
    encounter: { steps: [{ script: "card-smoke/encounter.ts" }], about: "plays a scenario's encounter cards and seeded games" },
    engines: { steps: [{ script: "checks/engine-digests.ts" }], about: "replays seeded random games on Node, Chromium, WebKit, Firefox and Hermes and compares the online digest after each intent (--engines=a,b --scenarios=<id>,... --games=<n> --steps=<n>)" },
    "phone-bundle": { steps: [{ script: "checks/phone-bundle.ts" }], about: "exports the Android and iOS bundles here and at the merge base with origin/main and fails unless each is byte-identical (--base <ref>, --keep, --if-desktop-work)" },
    a11y: { steps: [catalog, canvaskit, { script: "checks/a11y-web.ts" }], about: "audits the web screens with axe-core in Chromium" },
    small: { steps: [catalog, canvaskit, { script: "checks/small-phone.ts" }], about: "opens the web screens at the smallest phone sizes in Chromium and fails on text under 11 points, a broken word, a text past the window's side, a covered main button or a list that starts low" },
  },
  desktop: {
    dev: { steps: [{ script: "desktop/dev.ts" }], about: "opens Electron on the Metro web server (desktop/policy.ts allows localhost:8081 in this mode only)" },
    build: { steps: [{ script: "desktop/build.ts" }], about: "assets, the web export with EXPO_PUBLIC_DESKTOP=1 and the shell's bundle, in desktop/build (--skip-assets, --optional)" },
    pack: { steps: [{ script: "desktop/pack.ts" }], about: "electron-builder for this OS into desktop/out (APP_VERSION sets the version; --skip-build, --dir)" },
    smoke: { steps: [{ script: "checks/desktop-smoke.ts" }], about: "launches the desktop app on a seeded export and checks it (--skip-build, --app <packed app>, --require-bundle, --expect-version)" },
    stage: { steps: [{ script: "desktop/stage.ts" }], about: "the release job's installers from desktop/out, with a .sha256 each and the 2 GiB check (--tag, --out, --suffix, --github-output)" },
  },
  accounts: {
    "owner-client": { steps: [{ script: "accounts/owner-client.ts" }], about: "bundles the owner's statistics page's script (accounts/owner-client.ts) into accounts/owner-client.generated.ts; run it after a change to the page's script" },
    deploy: { steps: [{ script: "accounts/deploy.ts" }], about: "applies the D1 migrations and deploys the account server's Worker (--target test|production, --dry-run); refuses a target whose wrangler.toml still holds a placeholder; the release workflow runs it for the test target on a dry run and for production on a real release (docs/releasing.md, Account server)" },
  },
  rooms: {
    test: { steps: [{ script: VITEST, args: ["run", "--config", "rooms/workerd/vitest.config.mts"] }], about: "the room server's shell tests in workerd: hibernation between two intents, the alarm, two joins at once (docs/development.md, The room server on Cloudflare)" },
    deploy: { steps: [{ script: "rooms/deploy.ts" }], about: "deploys the room server's Worker (--target test|production, --dry-run); the account server is deployed first (docs/development.md, The room server on Cloudflare)" },
  },
  stats: {
    deploy: { steps: [{ script: "stats/deploy.ts" }], about: "applies the D1 migrations and deploys the stats server's Worker (--target test|production, --dry-run, --skip-unfilled); refuses a target whose wrangler.toml still holds a placeholder (docs/development.md, The stats server on Cloudflare)" },
    counts: { steps: [{ script: "stats/counts.ts" }], about: "prints the devices that sent the count signal by day, week, month and kind of app, read from the stats database with the owner's Wrangler login (--target test|production)" },
  },
  updates: {
    build: { steps: [{ script: "updates/build.ts" }], about: "writes the update server's files, signed, into --out as the bucket's layout: the desktop export and the phone bundles of expo export (--version, --desktop, --phone, --runtime-ios, --runtime-android, --out); keys come from the environment (docs/releasing.md, Updates for installed apps)" },
  },
  webapp: {
    build: { steps: [{ script: "webapp/build.ts" }], about: "assets and the web export with Cloudflare's headers, manifest, page list, ignore file and service worker, in webapp/build/web (--skip-assets, --optional, --skip-export, --stand-in-audio for a check without the real sounds and music)" },
    deploy: { steps: [{ script: "webapp/deploy.ts" }], about: "puts a built export on Cloudflare: the files over the asset limit into the target's R2 bucket by SHA-256, then wrangler deploy (--target test|production, --dir, --dry-run); only release.yml deploys the public site" },
    "fan-made": { steps: [{ script: "webapp/fan-made.ts" }], about: "push --target test|production [--dry-run] fills the target's fan-made R2 bucket from the pinned pictures in .cache, by SHA-256, only what it lacks; run it before the deploy that lists them" },
    language: { steps: [{ script: "webapp/language.ts" }], about: "push --target test|production [--dry-run] [--drop-rows] fills the target's language R2 bucket from the prepared Spanish and German pictures in .cache/language-prepared (pnpm assets language), as es/<sha256> and de/<sha256>, only what it lacks, and never writes a manifest that loses a row; run it before the deploy whose build lists them" },
    gate: { steps: [{ script: "webapp/deploy-gate.ts" }], about: "says whether a release may deploy the public site: only the highest released version may (--tag, writes deploy=true|false to GITHUB_OUTPUT)" },
    smoke: { steps: [{ script: "checks/webapp-smoke.ts", node: WEBAPP_NODE }], about: "checks a built export in Chromium and WebKit, served as Cloudflare serves it: isolation, the service worker, offline play, Restore, one page at a time, an update (--browser chromium|webkit|all, --dir <folder>, --url <deployed origin>)" },
  },
  browser: {
    shot: { steps: [catalog, canvaskit, { script: "browser/shot.ts" }], about: "opens routes of the web build in Chromium, writes PNGs to .agent/shots and prints each page's errors ([route...] --fixture <name> | --scene <id> '<layout>' | --moment <id>[/<name>] --tap <testID> --dark|--light|--mordor|--both|--all --landscape --ids --text --base <url>)" },
    run: { steps: [catalog, canvaskit, { script: "browser/run.ts" }], about: "runs a scratch Playwright script against the web build (<script.ts>, default export (app) => …; scripts/browser/app.ts)" },
    serve: { steps: [catalog, canvaskit, { script: "browser/serve.ts" }], about: "serves the web export on 127.0.0.1 until stopped (--port, --fresh, --reuse)" },
  },
  game: {
    list: { steps: [{ script: "game/game.ts", node: GAME_NODE, args: ["list"], env: QUIET }], about: "lists the fixtures and goldens pnpm game reads" },
    show: { steps: [{ script: "game/game.ts", node: GAME_NODE, args: ["show"], env: QUIET }], about: "a fixture or golden replayed to a moment, as text (<source> --at <n> | --until <cond>, --legal, --full, --send '<intent>', --json)" },
    log: { steps: [{ script: "game/game.ts", node: GAME_NODE, args: ["log"], env: QUIET }], about: "a fixture's or golden's intents, one line each, with their engine steps (<source> --from, --to, --until, --steps, --grep)" },
    scene: { steps: [{ script: "game/game.ts", node: GAME_NODE, args: ["scene"], env: QUIET }], about: "a table built from a test layout, read as show reads a game (<scenario-id> '<layout json>' | @<file>, then show's flags)" },
    diff: { steps: [{ script: "game/game.ts", node: GAME_NODE, args: ["diff"], env: QUIET }], about: "where a golden played now leaves its golden.json, with the table both reached (<scenario-id>/<golden>)" },
    moved: { steps: [{ script: "game/game.ts", node: GAME_NODE, args: ["moved"], env: QUIET }], about: "each golden whose golden.json differs from a base: result and last round before and after, first differing step, the records and cards that resolved there ([<base-ref>], default the merge base with origin/main)" },
  },
  doc: {
    index: { steps: [{ script: "docs/index.ts" }], about: "regenerates docs/INDEX.md" },
    section: { steps: [{ script: "docs/index.ts", args: ["section"] }], about: 'prints one doc section: <file> "<heading>"' },
    find: { steps: [{ script: "docs/index.ts", args: ["find"] }], about: 'lists the doc headings that hold the words: "<words>"' },
    rulings: { steps: [{ script: "docs/rulings.ts" }], about: 'prints each reading a doc stamps as the user\'s (file, section, sentence, date, card codes and line ids), filtered by [<words>]' },
  },
  words: {
    build: { steps: [{ script: "words/build.ts" }], about: "compiles the menu words' .po catalogues (lingui compile --strict) and writes the typed table src/ui/words/generated (--check builds in a scratch copy and fails on a difference)" },
  },
  worktree: {
    add: { steps: [{ script: "tools/worktree.ts", args: ["add"] }], about: "<branch> [<base-ref>]: a git worktree beside the repository with the dependencies installed (shared store), hooks, docs index and .cache linked" },
    remove: { steps: [{ script: "tools/worktree.ts", args: ["remove"] }], about: "<branch> [--force]: removes that worktree's folder, keeps the branch" },
  },
  release: {
    plan: { steps: [{ script: "release/plan.ts" }], about: "prints the next tag and its notes (--dry-run)" },
    news: { steps: [{ script: "release/news.ts" }], about: "writes the versions the app's News screen lists from the release tags (--planned <tag> adds the one being cut)" },
    source: { steps: [{ script: "release/sideload-source.ts" }], about: "writes a release's SideStore and AltStore source" },
    issues: { steps: [{ script: "release/issue-comments.ts" }], about: "writes the comment each issue a release names gets (--tag, --out)" },
    installs: { steps: [{ script: "release/installs.ts" }], about: "writes the README's installs badge from a dump of the releases (--releases, --out)" },
  },
};

// Groups whose leading arguments may name several commands (`pnpm assets catalog canvaskit pdfjs`).
const MULTI = new Set(["assets"]);

/** The command a group's arguments name, and the arguments left for its steps. A group with `all` runs it when the first argument names no command. */
export function resolve(group: string, args: readonly string[]): { command: Command; rest: string[] } | null {
  const commands = GROUPS[group];
  if (!commands) return null;
  const [first = "", ...rest] = args;
  const named = Object.hasOwn(commands, first) && first !== "all" ? commands[first] : undefined;
  if (named && MULTI.has(group)) {
    // `pnpm assets catalog canvaskit pdfjs` runs each named pack in the order given; the arguments after the last name go to every step.
    const steps = [...named.steps];
    let at = 0;
    while (at < rest.length) {
      const next = rest[at] ?? "";
      const more = Object.hasOwn(commands, next) && next !== "all" ? commands[next] : undefined;
      if (!more) break;
      steps.push(...more.steps);
      at += 1;
    }
    return { command: { steps, about: named.about }, rest: rest.slice(at) };
  }
  if (named) return { command: named, rest };
  const fallback = commands["all"];
  return fallback ? { command: fallback, rest: [...args] } : null;
}

function usage(group: string): string {
  const commands = GROUPS[group] ?? {};
  const names = Object.keys(commands).map((name) => (name === "all" ? `pnpm ${group}` : `pnpm ${group} ${name}`));
  const width = Math.max(0, ...names.map((name) => name.length));
  const lines = Object.values(commands).map((command, i) => `  ${(names[i] ?? "").padEnd(width)}  ${command.about}`);
  return [`usage: pnpm <${Object.keys(GROUPS).join("|")}> <command> [args]`, ...lines].join("\n");
}

/** The file a step runs: vitest's entry, or a script under `scripts/`. */
export function scriptPath(step: Step): string {
  if (step.script === VITEST) return path.join(path.dirname(createRequire(import.meta.url).resolve("vitest/package.json")), "vitest.mjs");
  return path.join(ROOT, "scripts", step.script);
}

/** `pnpm test --all-games`: the flag leaves vitest's arguments and sets TEST_ALL_GAMES, so no game file is skipped (scripts/tools/test-green.ts). */
export function takeAllGames(group: string, args: readonly string[]): { args: string[]; allGames: boolean } {
  const allGames = group === "test" && args.includes("--all-games");
  return { args: allGames ? args.filter((arg) => arg !== "--all-games") : [...args], allGames };
}

function run(log: Log, steps: readonly Step[], rest: readonly string[]): void {
  for (const step of steps) {
    const file = scriptPath(step);
    const argv = [...(step.node ?? []), file, ...(step.args ?? []), ...rest];
    log.debug(`node ${argv.join(" ")}`);
    // The config imports `.ts` modules that Vite's native loader reads as CommonJS and warns about on every run; the warning says nothing a run can act on.
    const quiet = step.script === VITEST ? { VITE_CONFIG_NATIVE_IGNORE_WARNING: "true" } : {};
    const child = spawnSync(process.execPath, argv, { cwd: ROOT, stdio: "inherit", env: { ...process.env, ...quiet, ...step.env } });
    if (child.status === 0) continue;
    process.exitCode = child.status ?? 1;
    return;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [group = "", ...given] = process.argv.slice(2);
  const { args, allGames } = takeAllGames(group, given);
  if (allGames) process.env.TEST_ALL_GAMES = "1";
  void runScript(group || "cli", (log) => {
    const resolved = resolve(group, args);
    if (resolved) return run(log, resolved.command.steps, resolved.rest);
    log.error(usage(group));
    process.exitCode = 1;
  }, { done: false });
}
