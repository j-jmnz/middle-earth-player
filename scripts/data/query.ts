import { readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { duration, runScript } from "../log.ts";
import { loadCards } from "./load-cards.ts";
import { DATA_DIR } from "./paths.ts";
import { progressionSchema } from "../../src/campaign/progression/schema.ts";
import { loadScenarios } from "./load-scenarios.ts";
import type { RuleEntry } from "./rules/spans.ts";
import { loadRulings } from "./rulings/store.ts";

// Loads data/cards, data/scenarios and data/rules/entries.json into an in-memory database and prints the rows
// of one query. There is no database file: the JSON stays canonical and diffable.
//   pnpm data query "select code,name,text from cards where encounterSet='Hunted'"
//   pnpm data query "select id, date, text from rulings where code = '01137'"
// Tables: cards (arrays and objects are JSON text), scenario_cards, rules, rulings (the designer rulings that name a card, scripts/data/rulings/store.ts), progression_steps (data/progression.json: one row for each step of each path; a Nightmare release has no position).
export function openDataDatabase(dataDir = DATA_DIR): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    create table cards (code text primary key, name text, type text, typeName text, sphere text, traits text, isUnique integer,
      cost text, deckLimit integer, threat integer, willpower integer, attack integer, defense integer, health integer,
      questPoints integer, victory integer, engagementCost integer, quantity integer, easyQuantity integer, encounterSet text,
      stage text, keywords text, timings text, text text, shadowText text, back text, hasErrata integer, hasFlavor integer, errata text,
      imagesrc text, deckLegal integer, printings text);
    create table scenario_cards (scenario text, code text, pile text, normal integer, easy integer);
    create table rules (id text primary key, doc text, page integer, title text, text text, terms text);
    create table rulings (id text, date text, code text, text text, reading text);
    create table progression_steps (path text, position integer, id text, name text, product text, released text, campaign text, scenarios text, packs text, optional integer, saga integer, origin text, nightmare integer);
  `);
  const json = (value: unknown) => (value == null ? null : JSON.stringify(value));
  const insertCard = db.prepare(`insert into cards values (${Array.from({ length: 32 }, () => "?").join(",")})`);
  for (const c of loadCards(dataDir)) {
    insertCard.run(c.code, c.name, c.type, c.typeName, c.sphere, json(c.traits), +c.isUnique, c.cost, c.deckLimit, c.threat, c.willpower, c.attack, c.defense, c.health, c.questPoints, c.victory, c.engagementCost, c.quantity, c.easyQuantity, c.encounterSet, c.stage, json(c.keywords), json(c.timings), c.text, c.shadowText, json(c.back), +c.hasErrata, +c.hasFlavor, c.errata, c.imagesrc, +c.deckLegal, json(c.printings));
  }
  const insertPlacement = db.prepare("insert into scenario_cards values (?,?,?,?,?)");
  for (const scenario of loadScenarios(undefined, dataDir)) for (const card of scenario.cards) insertPlacement.run(scenario.id, card.code, card.pile, card.normal, card.easy);
  const insertRule = db.prepare("insert into rules values (?,?,?,?,?,?)");
  for (const entry of JSON.parse(readFileSync(path.join(dataDir, "rules", "entries.json"), "utf8")) as RuleEntry[]) insertRule.run(entry.id, entry.doc, entry.page, entry.title, entry.text, json(entry.terms));
  const insertStep = db.prepare("insert into progression_steps values (?,?,?,?,?,?,?,?,?,?,?,?,?)");
  for (const progressionPath of progressionSchema.parse(JSON.parse(readFileSync(path.join(dataDir, "progression.json"), "utf8")))) {
    const insert = (step: (typeof progressionPath.steps)[number], position: number | null) =>
      insertStep.run(progressionPath.id, position, step.id, step.name, step.product, step.released, step.campaign, json(step.scenarios), json(step.packs), +step.optional, +step.saga, step.origin?.publisher ?? null, +(step.nightmare === true));
    progressionPath.steps.forEach((step, at) => insert(step, at + 1));
    // The Nightmare releases have no place among the steps until a progression takes them.
    for (const step of progressionPath.nightmare) insert(step, null);
  }
  // One row for each card an item names (code null for an item that names none); text is null until `pnpm data sync rulings` cached it.
  // `reading` is the item's row of the rulings ledger (agrees, not-applicable), null while it is unread (docs/agents/card-audit.md, Rulings ledger).
  const insertRuling = db.prepare("insert into rulings values (?,?,?,?,?)");
  for (const ruling of loadRulings(dataDir)) for (const code of ruling.cards.length > 0 ? ruling.cards : [null]) insertRuling.run(ruling.id, ruling.date, code, ruling.text, ruling.reading?.status ?? null);
  return db;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  // Rows go to stdout, one JSON object a line; the log (row count, timings, errors) goes to stderr.
  void runScript("data:query", (log) => {
    const sql = process.argv
      .slice(2)
      .filter((arg) => arg !== "--" && arg !== "--verbose" && arg !== "--quiet")
      .join(" ")
      .trim();
    if (sql === "") throw new Error('Usage: pnpm data query "select code, name from cards where encounterSet = \'Hunted\'"\nTables: cards, scenario_cards, rules, rulings, progression_steps');
    const begin = performance.now();
    const db = openDataDatabase();
    // The rulings' text is a cache, not committed: a search of it with none finds nothing, so say why.
    if (/\brulings\b/i.test(sql) && loadRulings().every((ruling) => ruling.text == null)) log.warn("the rulings table has no text (no .cache/rulings): run pnpm data sync rulings, then query again; id, date and code are still there");
    log.debug(`loaded data/ into memory in ${duration(performance.now() - begin)}; sql: ${sql}`);
    let rows: unknown[];
    try {
      rows = db.prepare(sql).all();
    } catch (error) {
      throw new Error(`The query did not run: ${sql}`, { cause: error });
    }
    for (const row of rows) console.log(JSON.stringify(row));
    log.info(`${rows.length} row${rows.length === 1 ? "" : "s"}`);
  }, { done: false });
}
