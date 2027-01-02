// `pnpm test small`: the web build opened at the smallest phone sizes the app supports (docs/agents/screen-standards.md, Every window size, on every
// change), each screen read for five faults: a text under 11 points, a word broken inside itself, a text past the window's side, a main button that is
// off the first window or under something else, and a list whose first item starts under the top 40% of the window. The static export and Chromium are those of `pnpm browser shot`; nothing leaves localhost.
//
// A screen joins SCREENS when it has been fitted to these sizes. The table's cards are drawn on a canvas, so only the words around them are read.
//
// Flags: --skip-export reuses the last export even when its inputs changed (an unchanged one is always reused); --only <words> reads the screens whose name
// holds the words.
import { availableParallelism } from "node:os";
import path from "node:path";

import { TEXT_FLOOR } from "../../src/ui/ui-scale.ts";
import { openApp, type App, type Size } from "../browser/app.ts";
import { ensureExport, serveExport } from "../browser/web-export.ts";
import { eachAtOnce } from "../data/sources/language-pictures.ts";
import { runScript, type Log } from "../log.ts";
import { ROOT } from "./tracked.ts";
import { readPage } from "./small-phone-page.ts";

// Each reader is a Chromium that draws in software: more of them than cores starve each other until a wait passes its 30 s.
const READERS = Math.max(2, availableParallelism());

const PORTRAITS: readonly Size[] = [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 375, height: 667 }];

type Page = Awaited<ReturnType<App["open"]>>;

// A new progression that begins at the Core Set Nightmare Decks, and its Release order: three open quests under one primary, the tallest current step.
async function nightmareStep(page: Page): Promise<void> {
  const click = (id: string) => page.locator(`[data-testid="${id}"]:visible`).first().click();
  await click("progression-nightmare");
  await click("progression-played-some");
  const start = '[data-testid="progression-start-nightmare-core-set"]';
  // The list of steps is virtual: a row is drawn once it is scrolled to.
  for (let turns = 0; turns < 60 && !(await page.locator(start).count()); turns += 1) {
    await page.mouse.move(page.viewportSize()!.width * 0.75, page.viewportSize()!.height * 0.75);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(150);
  }
  await click("progression-start-nightmare-core-set");
  await click("progression-begin");
  // The briefing of the first quest, whose Back is the Release order.
  await page.waitForSelector('[data-testid="deal"]');
  await click("briefing-back");
  await page.waitForSelector('[data-testid="progression-play"]');
  await page.waitForTimeout(900);
}

type Screen = {
  name: string;
  route: string;
  /** The testID that says the screen has settled. */
  ready: string;
  /** Taps that open the state to read, as Playwright selectors. */
  tap?: readonly string[];
  /** What opens a state a tap alone cannot reach, before `tap`. */
  prepare?: (page: Page) => Promise<void>;
  /** The testID of the button that must be whole in the first window. */
  primary?: string;
  /** A list: the selector of its items, the first of which must start in the top 40% of the window. */
  first?: string;
  /** A save fixture opened before the screen, which makes it the run Campaigns opens on. */
  seed?: string;
  /** The testID of the choice that must be whole in the first window with the phone on its side. */
  sideways?: string;
  /** The table: read on its side. */
  landscape?: boolean;
};

// `duo` is a campaign with two seats of four heroes, the one saved last; `lost` one with one seat of four, whose first scenario is lost.
const ALL: readonly Screen[] = [
  // Two seats of four and a next stop whose name takes two lines: the least room Resume has.
  { name: "Campaigns, a long name", route: "/", ready: "continue", primary: "continue", seed: "company-lost" },
  { name: "Campaigns, two seats", route: "/", ready: "continue", primary: "continue", seed: "duo" },
  // Its Resolution files the run History, Profile and Feats read, and makes `lost` the run Campaigns opens on.
  { name: "Resolution", route: "/resolution/save-e2e-lost", ready: "resolution" },
  { name: "Campaigns", route: "/", ready: "continue", primary: "continue" },
  { name: "History", route: "/history", ready: "history", first: '[data-testid^="entry-"]' },
  { name: "Scenarios", route: "/scenarios", ready: "scenarios", first: '[data-testid="scenarios"] [data-testid^="box-"]' },
  { name: "Decks", route: "/decks", ready: "decks-search", first: '[data-testid="decks"] [data-testid^="deck-"]:not([data-testid="deck-new"])' },
  { name: "Decks filter", route: "/decks", ready: "decks-search", tap: ['[data-testid="decks-filter"]:visible'] },
  { name: "Cards", route: "/cards", ready: "pool-search", first: '[data-testid^="card-"]' },
  // The app keeps the side of the Cards tab, so this one picks its own.
  { name: "Cards filter", route: "/cards", ready: "cards-view-player", tap: ['[data-testid="cards-view-player"]:visible', '[data-testid="pool-filter"]:visible'], primary: "pool-apply" },
  { name: "Encounter cards", route: "/cards", ready: "cards-view-encounter", tap: ['[data-testid="cards-view-encounter"]:visible'], first: '[data-testid^="section-cards-product-"]' },
  { name: "Hero choice", route: "/hero-swap/save-e2e-lost?scenarioId=mec109-01&seat=0&party=01001,01002&others=&out=01001", ready: "hero-choice-search", first: '[data-testid^="hero-choice-"]:not([data-testid="hero-choice-back"], [data-testid="hero-choice-search"])' },
  { name: "Hero choice, a free trade", route: "/hero-swap/save-e2e-lost?scenarioId=mec109-01&seat=0&party=01001,01002&others=&free=1", ready: "hero-choice-search", first: '[data-testid^="hero-trade-out-"]' },
  { name: "Profile", route: "/profile", ready: "profile-games" },
  { name: "Feats", route: "/feats", ready: "feats" },
  // This export downloads no language's pictures, so the page has its Menus card alone.
  { name: "Language", route: "/settings/language", ready: "language-card-menus" },
  { name: "Language, the list open", route: "/settings/language", ready: "language-card-menus", tap: ['[data-testid="language-card-menus"]:visible'], primary: "language-sheet-done" },
  { name: "News", route: "/news", ready: "news-versions" },
  { name: "The hubs' menu", route: "/", ready: "continue", tap: ['[data-testid="hub-menu-open"]:visible'], primary: "settings-open" },
  { name: "Card", route: "/card/01001", ready: "card-stats" },
  { name: "Adding cards", route: "/deck/wisdom-and-wizardry", ready: "deck-editor", tap: ['[data-testid^="deck-add-"]:visible'], primary: "pool-done", first: '[data-testid^="card-"]' },
  { name: "Campaign path", route: "/path/save-e2e-lost", ready: "path-play", primary: "path-play" },
  // Two seats, each a row, both over the bar.
  { name: "Briefing", route: "/briefing/save-e2e-duo/a-shadow-of-the-past", ready: "deal", primary: "seat-fold-1", sideways: "difficulty-normal", seed: "duo" },
  { name: "Standalone briefing", route: "/standalone/briefing/passage-through-mirkwood", ready: "deal", primary: "seat-fold-0", sideways: "difficulty-normal" },
  { name: "Briefing, a long name", route: "/standalone/briefing/mustering-of-the-rohirrim", ready: "deal", primary: "seat-fold-0" },
  { name: "Briefing, the decks open", route: "/standalone/briefing/passage-through-mirkwood", ready: "deal", tap: ['[data-testid="seat-fold-0"]:visible'], primary: "deal" },
  // It makes a progression, which the hub then shows: after the screens that read the hub.
  { name: "Release order, a Nightmare step", route: "/progression/new", ready: "progression-setup", prepare: nightmareStep, primary: "progression-play", sideways: "progression-play" },
  { name: "Quest stage", route: "/table/save-e2e-duo", ready: "quest-advance", landscape: true },
  { name: "Table", route: "/table/save-e2e-duo", ready: "quest-advance", tap: ['[data-testid="quest-advance"] >> text="Continue"'], primary: "table-menu", landscape: true },
  { name: "Table menu", route: "/table/save-e2e-duo", ready: "quest-advance", tap: ['[data-testid="quest-advance"] >> text="Continue"', '[data-testid="table-menu"]:visible'], primary: "table-back", landscape: true },
];
const only = process.argv.includes("--only") ? (process.argv[process.argv.indexOf("--only") + 1] ?? "") : "";
const SCREENS = ALL.filter((screen) => screen.name.includes(only));
// The screens whose words are longest in German, the longest of the menu languages (docs/design-system.md, Type).
const GERMAN = new Set(["Language", "Language, the list open", "Campaigns", "Card", "Adding cards", "Scenarios", "Decks", "Cards filter", "Campaign path", "Briefing", "Standalone briefing", "News", "The hubs' menu", "Release order, a Nightmare step"]);

// The screens also read with the phone on its side, which Settings' Screen orientation allows. The dock is a rail there, and half the height goes to the head,
// so a list's first item has no line to keep; the main button counts where it is on the first screen, and a briefing shows its first choice.
const SIDEWAYS = new Set(["Campaigns", "Campaigns, two seats", "Scenarios", "Decks", "Cards", "Cards filter", "News", "Briefing", "Standalone briefing", "Release order, a Nightmare step"]);

function onItsSide({ first: _, primary, sideways, seed = "lost", ...screen }: Screen): Screen {
  const shown = sideways ?? (/^Campaigns|filter$/.test(screen.name) ? primary : undefined);
  return { ...screen, seed, ...(shown ? { primary: shown } : {}) };
}

async function readScreen(app: App, screen: Screen, size: Size, language: string): Promise<string[]> {
  const at = `${screen.name}${language} ${size.width}x${size.height}`;
  try {
    return (await faultsOn(app, screen)).map((fault) => `${at}: ${fault}`);
  } catch (error) {
    throw new Error(`${at}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
}

async function faultsOn(app: App, screen: Screen): Promise<string[]> {
  if (screen.seed) await app.seed(screen.seed);
  const page = await app.open(screen.route, { wait: screen.ready, settle: 900 });
  await screen.prepare?.(page);
  if (screen.tap) {
    for (const tap of screen.tap) await page.locator(tap).first().click();
    await page.waitForSelector(`[data-testid="${screen.primary ?? screen.ready}"]`);
    await page.waitForTimeout(500);
  }
  return page.evaluate(readPage, { floor: TEXT_FLOOR, primary: screen.primary ?? null, first: screen.first ?? null });
}

async function readSize(base: string, size: Size, language: "English" | "German", log: Log): Promise<string[]> {
  const app = await openApp({ base, size, out: path.join(ROOT, ".agent", "shots") });
  const found: string[] = [];
  try {
    await app.seed("lost");
    if (language === "German") {
      const page = await app.open("/settings/language");
      for (const id of ["language-card-menus", "app-settings-language-de", "language-sheet-done"]) await page.locator(`[data-testid="${id}"]:visible`).click();
      await page.waitForTimeout(700);
      for (const screen of SCREENS.filter((item) => GERMAN.has(item.name))) found.push(...(await readScreen(app, screen, size, " (German)")));
    } else {
      for (const screen of SCREENS.filter((item) => !item.landscape)) found.push(...(await readScreen(app, screen, size, "")));
    }
    log.debug(`${size.width}x${size.height} ${language}: ${found.length} faults`);
  } finally {
    await app.close();
  }
  return found;
}

/** The table's screens and those a player can turn, with the phone of `size` on its side. */
async function readSideways(base: string, { width, height }: Size): Promise<string[]> {
  const size = { width: height, height: width };
  const app = await openApp({ base, size, out: path.join(ROOT, ".agent", "shots") });
  const found: string[] = [];
  try {
    await app.seed("lost");
    for (const screen of SCREENS.filter((item) => SIDEWAYS.has(item.name)).map(onItsSide)) found.push(...(await readScreen(app, screen, size, " (on its side)")));
    await app.seed("duo");
    for (const screen of SCREENS.filter((item) => item.landscape)) found.push(...(await readScreen(app, screen, size, "")));
  } finally {
    await app.close();
  }
  return found;
}

async function main(log: Log): Promise<void> {
  if (SCREENS.length === 0) throw new Error(`no screen's name holds "${only}"`);
  const { server, base } = await serveExport(ensureExport(log, { reuse: process.argv.includes("--skip-export") }));
  try {
    // The longest first, so the short ones fill the end.
    const readers = [
      ...PORTRAITS.map((size) => () => readSize(base, size, "English", log)),
      ...PORTRAITS.map((size) => () => readSize(base, size, "German", log)),
      ...PORTRAITS.map((size) => () => readSideways(base, size)),
    ];
    const found: string[] = [];
    await eachAtOnce(readers, READERS, async (read) => {
      found.push(...(await read()));
    });
    for (const fault of found) log.error(fault);
    if (found.length > 0) throw new Error(`${found.length} fault${found.length === 1 ? "" : "s"} on a small phone`);
    log.notice(`${SCREENS.length} screens at ${PORTRAITS.length} sizes: no small text, broken word, text past the side, covered button or low first item`);
  } finally {
    server.close();
  }
}

await runScript("test:small", main, { done: false });
