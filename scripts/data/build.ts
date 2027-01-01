import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { Card } from "../../src/catalog/card-facts.ts";
import { createLog, runScript, verbose, type Log } from "../log.ts";
import { buildWords } from "../words/build.ts";
import { DATA_DIR, ROOT } from "./paths.ts";
import { buildIcons } from "./icons.ts";
import { buildCards, parseOverrides } from "./normalize/cards.ts";
import { sourceOriginProblems } from "./sources/origins.ts";
import type { SourceRecord } from "./sources/fetch.ts";
import { loadRaw } from "./normalize/load-raw.ts";
import { readItalianRows, renderItalianFiles } from "./italian-files.ts";
import { asksFileNames, checkAsksNames, renderAsksBarrel } from "./effects/asks-barrel.ts";
import { authoredFileNames, authoredOrder, renderAuthoredBarrel } from "./effects/barrel.ts";
import { boxCodes, boxOwners, generateEffects, renderGenerated } from "./effects/generate.ts";
import { applyPrinted, immuneFromText } from "./normalize/printed.ts";
import { buildCampaignIndex } from "./normalize/campaigns.ts";
import { buildProgression, renderProgression } from "./progression.ts";
import { collectionSchema } from "../../src/catalog/collection.ts";
import { parseRingsDbPacks } from "../../src/catalog/boundary.ts";
import { publisherProblems, stampCardOrigins, unpublishedPackProblems } from "./normalize/origin.ts";
import { ALEP_PACKS } from "./sources/ringsdb.ts";
import { CAMPAIGNS } from "./campaign-defs.ts";
import { buildScenarios } from "./normalize/scenarios.ts";
import { loadPrebuiltDecks } from "./prebuilt-decks.ts";
import { playerOctgnIds } from "./octgn-ids.ts";
import { loadTestDecks } from "./test-decks.ts";
import { loadStarterDecks } from "./starter-decks.ts";
import { loadLedger, verifyScans } from "./printed/ledger.ts";
import { withPool } from "./printed/pool.ts";
import { extractAll, OFFICIAL_PDFS, parseColumns, publisherPdfs } from "./rules/extract.ts";
import { buildSteps } from "./rules/steps.ts";
import { buildAchievements } from "./rules/achievements.ts";
import { buildEntries, indexSchema } from "./rules/spans.ts";
import { renderIds, renderNames, shareLists } from "./share-lists.ts";
import { readSpanishText } from "./sources/spanish-text.ts";
import { spanishOverridesSchema } from "./spanish/overrides.ts";
import { spanishReport } from "./spanish/report.ts";
import { buildSpanishWords, errataCodes, renderSpanishWords } from "./spanish/words.ts";
import { renderStatsIds } from "./stats-lists.ts";

// Offline and deterministic: data/raw -> data/cards. The same input writes the same bytes.
// DATA_OUT overrides the output directory so data check can build into a temporary one.
function cardsFile(card: Card): string {
  return card.printings[0]?.pack ?? "unknown";
}

export function renderCardFile(cards: readonly Card[]): string {
  return `[\n${cards.map((card) => `  ${JSON.stringify(card)}`).join(",\n")}\n]\n`;
}

// The page of a campaign's booklet where each scenario's setup span sits (<prefix>.setup-<scenario id> in data/rules/index.json,
// checked against the booklet's text), `doc` being the booklet's rules document. A scenario with no such span in that booklet
// has no page: Mirkwood Paths opens the Learn to Play, which does not print The Oath's setup.
export function bookletPages(entries: readonly { id: string; doc?: string; page: number }[], scenarios: readonly string[], doc = "mec109"): Record<string, number> {
  const pages = new Map(entries.filter((entry) => entry.doc === undefined || entry.doc === doc).map((entry) => [entry.id.replace(/^[a-z0-9]+\./, ""), entry.page]));
  return Object.fromEntries(scenarios.flatMap((id) => (pages.has(`setup-${id}`) ? [[id, pages.get(`setup-${id}`) ?? 0]] : [])));
}

const buildLog = createLog("data:build");

export function build(outDir = process.env.DATA_OUT ?? DATA_DIR, log: Log = buildLog): void {
  log.debug(`writing into ${outDir}`);
  const overrides = parseOverrides(JSON.parse(readFileSync(path.join(DATA_DIR, "overrides.json"), "utf8")));
  const raw = log.step("read data/raw", () => loadRaw());
  const sourceCards = log.step("normalize cards", () => buildCards(raw, overrides));
  const report = sourceCards.report;
  const ledger = loadLedger();
  const scanProblems = verifyScans(ledger, undefined, sourceCards.cards);
  if (scanProblems.length > 0) throw new Error(`printed-text ledger: ${scanProblems.join("; ")}`);
  const printed = applyPrinted(sourceCards.cards, ledger);
  const publisherMistakes = [...publisherProblems(CAMPAIGNS), ...unpublishedPackProblems(raw.packs, ALEP_PACKS)];
  if (publisherMistakes.length > 0) throw new Error(`fan-made publishers: ${publisherMistakes.join("; ")}`);
  const cards = stampCardOrigins(immuneFromText(printed.cards), ledger);
  log.info(`printed: ${ledger.entries.length} ledger entries; ${printed.differences.length} differ from the source text${printed.differences.length > 0 && !verbose() ? " (--verbose lists them)" : ""}`);
  for (const difference of printed.differences) log.debug(`  ${difference.key}: ledger ${JSON.stringify(difference.ledger)} | source ${JSON.stringify(difference.source)}`);
  const byPack = new Map<string, Card[]>();
  for (const card of cards) byPack.set(cardsFile(card), [...(byPack.get(cardsFile(card)) ?? []), card]);
  const dir = path.join(outDir, "cards");
  log.step(`write ${byPack.size} card files`, () => {
    mkdirSync(dir, { recursive: true });
    for (const file of readdirSync(dir)) rmSync(path.join(dir, file));
    for (const [pack, list] of [...byPack].sort(([a], [b]) => a.localeCompare(b))) writeFileSync(path.join(dir, `${pack}.json`), renderCardFile(list));
  });
  // Rule text: re-extracted only when a cached PDF's sha256 differs from the committed markdown.
  const sources = JSON.parse(readFileSync(path.join(DATA_DIR, "sources.json"), "utf8")) as { sources: Record<string, Pick<SourceRecord, "origin" | "publisher" | "licence"> & { files: { path: string; sha256: string }[] }> };
  const originProblems = sourceOriginProblems(sources.sources);
  if (originProblems.length > 0) throw new Error(`data/sources.json: ${originProblems.join("; ")}`);
  // The documents are the official rules PDFs and the PDFs of a source that has an origin (the publisher's rules sheets), the last only once data/rules/columns.json has boxes for them.
  const columns = parseColumns(readFileSync(path.join(DATA_DIR, "rules", "columns.json"), "utf8"));
  const publisherDocs = publisherPdfs(sources.sources).filter((pdf) => columns[pdf.doc] !== undefined);
  const pinned = new Map([...(sources.sources.rules?.files ?? []), ...publisherDocs.flatMap((pdf) => sources.sources[pdf.source]?.files ?? [])].map((file) => [file.path, file.sha256]));
  const { entries, steps, achievements } = log.step("rules", () => {
    const docs = extractAll(outDir, pinned, columns, [...OFFICIAL_PDFS, ...publisherDocs]);
    const ruleEntries = buildEntries(indexSchema.parse(JSON.parse(readFileSync(path.join(DATA_DIR, "rules", "index.json"), "utf8"))), docs);
    writeFileSync(path.join(outDir, "rules", "entries.json"), `[\n${ruleEntries.map((entry) => `  ${JSON.stringify(entry)}`).join(",\n")}\n]\n`);
    const achievements = buildAchievements(ruleEntries);
    writeFileSync(path.join(outDir, "rules", "achievements.json"), `[\n${achievements.map((entry) => `  ${JSON.stringify(entry)}`).join(",\n")}\n]\n`);
    const ruleSteps = buildSteps(readFileSync(path.join(DATA_DIR, "raw", "dragncards", "steps.json"), "utf8"), ruleEntries);
    writeFileSync(path.join(outDir, "rules", "steps.json"), `[\n${ruleSteps.map((step) => `  ${JSON.stringify(step)}`).join(",\n")}\n]\n`);
    return { entries: ruleEntries, steps: ruleSteps, achievements };
  });
  log.info(`rules: ${entries.length} entries, ${steps.length} framework steps`);
  // The Spanish names and texts the checks pass (data/cards-es.json), held against our English text.
  const spanish = log.step("Spanish card text", () =>
    buildSpanishWords({
      cards,
      rows: readSpanishText(),
      overrides: spanishOverridesSchema.parse(JSON.parse(readFileSync(path.join(DATA_DIR, "overrides-es.json"), "utf8"))),
      errata: errataCodes(entries),
    }),
  );
  writeFileSync(path.join(outDir, "cards-es.json"), renderSpanishWords(spanish));
  log.info(`Spanish: ${spanish.filter((card) => card.name !== undefined).length} names, ${spanish.filter((card) => card.text !== undefined || card.shadow !== undefined || card.textB !== undefined).length} texts, ${spanish.filter((card) => card.held).length} texts held back`);
  log.debug(spanishReport(cards, spanish).join("\n  "));
  const buildResult = log.step("scenarios", () => buildScenarios(raw, cards, overrides, entries));
  if (buildResult.problems.length > 0) {
    const perScenario = new Map<string, number>();
    for (const problem of buildResult.problems) perScenario.set(problem.split(":")[0] ?? problem, (perScenario.get(problem.split(":")[0] ?? problem) ?? 0) + 1);
    log.info(`unbuilt scenarios (cross-checks failed${verbose() ? "" : "; run with --verbose for each"}): ${[...perScenario].map(([name, count]) => `${name} ${count}`).join(", ")}`);
    log.debug(`  ${buildResult.problems.join("\n  ")}`);
  }
  // The starter decklists are a hand-checked input (data/starter-decks.json), pinned to the MEC109 span that prints them.
  // Only the saga campaign has them. Key order is the file's: the booklet fields come last so the Fellowship's lines stay put.
  const built = {
    ...buildResult,
    campaigns: buildResult.campaigns.map(({ data: campaign, def }) => ({
      id: campaign.id,
      name: campaign.name,
      ...(def.publisher !== undefined ? { origin: { publisher: def.publisher } } : {}),
      scenarios: campaign.scenarios,
      ...(def.kind === "cycle" ? { kind: "cycle" as const } : {}),
      ...(campaign.later !== undefined ? { later: campaign.later } : {}),
      campaignCards: campaign.campaignCards,
      prelude: campaign.prelude,
      starterDecks: def.starterDecks ? loadStarterDecks(cards, entries) : [],
      ...(def.bookletDoc !== undefined ? { bookletPages: bookletPages(entries, campaign.scenarios, def.bookletDoc) } : {}),
      ...(campaign.bookletId !== undefined ? { bookletId: campaign.bookletId } : {}),
      saga: campaign.saga,
      ...(def.xp ? { xp: true } : {}),
    })),
  };
  const scenarioDir = path.join(outDir, "scenarios");
  const campaignDir = path.join(outDir, "campaigns");
  mkdirSync(scenarioDir, { recursive: true });
  mkdirSync(campaignDir, { recursive: true });
  for (const file of readdirSync(scenarioDir)) rmSync(path.join(scenarioDir, file));
  for (const scenario of built.scenarios) writeFileSync(path.join(scenarioDir, `${scenario.id}.json`), `${JSON.stringify(scenario, null, 2)}\n`);
  for (const file of readdirSync(campaignDir)) rmSync(path.join(campaignDir, file));
  // A cycle's file has no campaign cards or prelude (campaignDataSchema reads them as empty).
  for (const campaign of built.campaigns) {
    const file = campaign.kind === "cycle" ? Object.fromEntries(Object.entries(campaign).filter(([key]) => key !== "campaignCards" && key !== "prelude")) : campaign;
    writeFileSync(path.join(campaignDir, `${campaign.id}.json`), `${JSON.stringify(file, null, 2)}\n`);
  }
  // Pre-built player decks (data/prebuilt-decks.json): the Learn to Play's core decks, the two starters and every printed decklist.
  const prebuilt = log.step("pre-built decks", () => loadPrebuiltDecks(raw, cards, entries));
  mkdirSync(path.join(outDir, "decks"), { recursive: true });
  writeFileSync(path.join(outDir, "decks", "prebuilt.json"), `${JSON.stringify(prebuilt, null, 2)}\n`);
  log.info(`pre-built decks: ${prebuilt.length}`);
  log.debug(`  ${prebuilt.map((deck) => deck.id).join(", ")}`);
  // RingsDB's OCTGN ids of the player cards, for the deck file import (scripts/data/octgn-ids.ts).
  const octgn = playerOctgnIds(raw, cards);
  writeFileSync(path.join(outDir, "decks", "octgn.json"), `${JSON.stringify(octgn)}\n`);
  log.info(`OCTGN ids: ${Object.keys(octgn).length}`);
  // The RingsDB decklists the fixture games play (data/decks/test-decks.json), kept apart from the pre-built decks.
  const testDecks = log.step("test decks", () => loadTestDecks(cards));
  writeFileSync(path.join(outDir, "decks", "test-decks.json"), `${JSON.stringify(testDecks, null, 2)}\n`);
  const campaignIndex = buildCampaignIndex(raw, overrides, built.campaigns);
  writeFileSync(path.join(campaignDir, "index.json"), `${JSON.stringify(campaignIndex, null, 2)}\n`);
  // The progression paths (docs/brief.md, Progression): the products in the order they came out, from RingsDB's dates, the product table and the built scenarios.
  const progression = log.step("progression", () =>
    buildProgression({
      packs: parseRingsDbPacks(JSON.parse(readFileSync(path.join(DATA_DIR, "raw", "ringsdb", "packs.json"), "utf8")) as unknown),
      cards,
      campaigns: built.campaigns,
      overrides,
      knownPacks: [...new Set([...collectionSchema.parse(JSON.parse(readFileSync(path.join(DATA_DIR, "collection.json"), "utf8"))).flatMap((set) => set.packs), ...ALEP_PACKS])],
    }),
  );
  writeFileSync(path.join(outDir, "progression.json"), renderProgression(progression));
  log.info(`progression: ${progression.map((entry) => `${entry.id} ${entry.steps.length} steps`).join(", ")}`);
  const effectsDir = process.env.EFFECTS_OUT ?? path.join(ROOT, "src", "effects", "generated");
  mkdirSync(effectsDir, { recursive: true });
  const generated = log.step("effects", () => generateEffects(cards, built.scenarios, built.campaigns, withPool(ledger, cards)));
  // One generated file per campaign, holding the box cards of its product; the rest of the player pool is player-pool.ts.
  const box = boxCodes(built.campaigns, built.scenarios);
  const owners = boxOwners(built.campaigns, built.scenarios);
  for (const campaign of built.campaigns) {
    writeFileSync(path.join(effectsDir, `${campaign.id}.ts`), renderGenerated(generated.effects.filter((effect) => owners.get(effect.cardCode) === campaign.id), campaign.id));
  }
  writeFileSync(path.join(effectsDir, "player-pool.ts"), renderGenerated(generated.effects.filter((effect) => !box.has(effect.cardCode)), "player pool", "POOL_GENERATED_EFFECTS"));
  // The authored files, merged in campaign order (Metro cannot glob them).
  const authored = authoredOrder(authoredFileNames(path.join(ROOT, "src", "effects", "authored")), built.campaigns, built.scenarios);
  writeFileSync(path.join(effectsDir, "authored.ts"), renderAuthoredBarrel(authored));
  // The asks files, the choice words kept as data beside the records (src/play/words/asks.ts).
  const asksNames = asksFileNames(path.join(ROOT, "src", "play", "words", "asks"));
  checkAsksNames(asksNames, built.scenarios);
  const asksOut = process.env.ASKS_OUT ?? path.join(ROOT, "src", "play", "words", "asks");
  mkdirSync(asksOut, { recursive: true });
  writeFileSync(path.join(asksOut, "index.ts"), renderAsksBarrel(asksNames));
  // The Italian picture list the app reads (scripts/data/italian-files.ts).
  const italianOut = process.env.ITALIAN_OUT ?? path.join(ROOT, "src", "screens", "images", "language");
  mkdirSync(italianOut, { recursive: true });
  writeFileSync(path.join(italianOut, "it.ts"), renderItalianFiles(readItalianRows()));
  // The lists the share to Discord reads, one for the account server and one for the bot (scripts/data/share-lists.ts).
  const shareOut = process.env.SHARE_OUT ?? ROOT;
  const lists = shareLists(cards, built.scenarios, built.campaigns.map(({ id, name }) => ({ id, name })), achievements);
  mkdirSync(path.join(shareOut, "accounts"), { recursive: true });
  mkdirSync(path.join(shareOut, "discord"), { recursive: true });
  writeFileSync(path.join(shareOut, "accounts", "share-ids.generated.ts"), renderIds(lists));
  writeFileSync(path.join(shareOut, "discord", "share-names.generated.ts"), renderNames(lists));
  mkdirSync(path.join(shareOut, "stats"), { recursive: true });
  writeFileSync(path.join(shareOut, "stats", "ids.generated.ts"), renderStatsIds(lists, cards));
  log.info(`share lists: ${lists.feats.length} feats, ${lists.printed.length} printed achievements, ${lists.scenarios.length} scenarios, ${lists.heroes.length} heroes`);
  const icons = log.step("icons", () => buildIcons(process.env.ICONS_OUT ?? path.join(ROOT, "assets", "icons"), process.env.ICON_MODULES_OUT ?? path.join(ROOT, "src", "ui", "icons")));
  log.info(`icons: ${icons.length} (${icons.filter((icon) => icon.kind === "vector").length} vector, ${icons.filter((icon) => icon.kind === "raster").length} raster)`);
  log.info(`effects: ${generated.effects.length} generated, ${generated.unmatched.length} lines without a template`);
  const usage = Object.entries(generated.usage);
  log.info(`templates: ${usage.length} used for ${usage.reduce((sum, [, lines]) => sum + lines, 0)} lines${verbose() ? "" : " (--verbose lists them)"}`);
  log.debug(`  ${usage.map(([id, lines]) => `${id} x${lines}`).join(", ")}`);
  log.info(`scenarios: ${built.scenarios.map((scenario) => scenario.id).join(", ") || "none"}`);
  log.info(`cards: ${cards.length} in ${byPack.size} packs`);
  if (report.twinless.length > 0) log.warn(`twinless without override: ${report.twinless.join(", ")}`);
  const unknown = Object.entries(report.unknownKeywords).sort(([a], [b]) => a.localeCompare(b));
  log.info(`unknown keyword tokens: ${unknown.length === 0 ? "none" : unknown.map(([k, n]) => `${k} x${n}`).join(", ")}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) void runScript("data:build", (log) => {
    build(undefined, log);
    buildWords(ROOT, log.child("words"));
  });
