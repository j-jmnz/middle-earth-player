import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// Menu words are keys in src/ui/words, in English and Italian (docs/architecture.md, Menu words). This test reads the files of the moved areas and
// fails on an English-looking literal in JSX text, in a label-like attribute or property, or as the first argument of `announce(`. A literal that
// stays English on purpose goes in ALLOWED with its reason.
const ROOT = join(import.meta.dirname, "../..");
const AREAS = [
  "src/screens", "src/play/chrome", "src/play/choice/dock", "src/play/phases", "src/play/readouts", "src/play/cards", "src/play/dream-chaser",
  "src/play/spotlight", "src/ui",
];
// The choice folder is read file by file (its subfolder `dock` is an area above); a file of the engine's own sentences is allowed below.
const FILES = ["src/play/choice"];
const SKIP_DIRS = new Set(["words", "showcase", "node_modules"]);
const PROPS = new Set(["label", "title", "hint", "placeholder", "accessibilityLabel", "accessibilityHint", "scrimLabel", "closeLabel", "note", "passNote", "armed", "pass", "why", "confirm"]);

// What stays English on purpose. `file` matches the path; `text` is the literal, or "*" for every finding in the files. Each has its reason.
type Allowed = { file: RegExp; text: string; reason: string };
const ALLOWED: readonly Allowed[] = [
  { file: /^src\/screens\/deck\/deck-sections\.ts$/, text: "*", reason: "RingsDB's own section headings: the text export writes them and the import reads them, and the data build reads the same file" },
  { file: /^src\/screens\/routes\/e2e\/update\.tsx$/, text: "*", reason: "a screenshot fixture route, never shown to a player" },
  { file: /^src\/screens\/account\/test-server\.ts$/, text: "*", reason: "sample names of the test account server, never shown" },
  { file: /^src\/screens\/campaign\/wilderland-log\.tsx$/, text: "*", reason: "the campaign log sheet's own headings, as printed" },
  { file: /^src\/screens\/routes\/log\/\[saveId\]\.tsx$/, text: "*", reason: "the campaign log sheet's own headings and printed names" },
  { file: /^src\/screens\/routes\/path\/\[saveId\]\.tsx$/, text: "Pool", reason: "the campaign sheet's own heading, as printed" },
  { file: /^src\/screens\/images\/storage\/rows\.ts$/, text: "*", reason: "action ids; words.ts maps each to its key" },
  { file: /^src\/screens\/routes\/_layout\.tsx$/, text: "Middle-Earth Player", reason: "the app's name" },
  { file: /^src\/screens\/table\/top-bar(\.canvaskit)?\.tsx$/, text: "*", reason: "the printed dial names Life, Pursuit and Burden" },
  { file: /^src\/play\/phases\/rail\.ts$/, text: "*", reason: "step titles and notes the engine's steps print, as the choice sheets do" },
  { file: /^src\/play\/dream-chaser\/heading\.ts$/, text: "Heading", reason: "the printed dial name" },
  { file: /^src\/play\/readouts\/quest-advance-view\.tsx$/, text: "*", reason: "the printed When revealed and the Caves map buttons of the Helm's Deep readouts" },
  { file: /^src\/play\/readouts\/(?!.*\.tsx$).*\.ts$/, text: "*", reason: "scenario readout labels name the scenario's own dials and cards (game words)" },
  { file: /^src\/play\/choice\/(sheets|sea-sheets|combat-sheets|pay)\.ts$/, text: "*", reason: "the titles, notes and buttons of the engine's rule windows (a test, a defense, a mulligan, a Sailing step), game words as rail.ts's steps are" },
];

function topFiles(dir: string): string[] {
  return readdirSync(join(ROOT, dir)).filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)).map((name) => `${dir}/${name}`);
}

function files(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(join(ROOT, dir))) {
    const path = `${dir}/${name}`;
    if (statSync(join(ROOT, path)).isDirectory()) {
      if (!SKIP_DIRS.has(name)) out.push(...files(path));
    } else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

// Words, not keys or codes: letters and a space, or one capitalised word of three letters or more.
function looksEnglish(text: string): boolean {
  const t = text.trim();
  return /^[A-Za-z][A-Za-z'’,.!?:;-]*( +[A-Za-z0-9'’,.!?:;()-]+)+$/.test(t) || /^[A-Z][a-z]{2,}[.!?:]?$/.test(t);
}

function nameOf(node: ts.Node | undefined): string | null {
  if (!node) return null;
  if (ts.isIdentifier(node) || ts.isStringLiteral(node)) return node.text;
  return null;
}

function findings(path: string): string[] {
  const source = ts.createSourceFile(path, readFileSync(join(ROOT, path), "utf8"), ts.ScriptTarget.Latest, true, path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: string[] = [];
  const check = (text: string) => {
    if (looksEnglish(text)) found.push(text.trim());
  };
  const literalsOf = (expression: ts.Expression) => {
    if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) check(expression.text);
    // A template with values: its fixed parts with each value written N ("Commit N"), so a sentence built at the call site is caught.
    else if (ts.isTemplateExpression(expression)) {
      const fixed = expression.head.text + expression.templateSpans.map((span) => span.literal.text).join(" ");
      if (/[A-Za-z]{3,}/.test(fixed)) check(expression.head.text + expression.templateSpans.map((span) => `N${span.literal.text}`).join(""));
    }
    else if (ts.isConditionalExpression(expression)) {
      literalsOf(expression.whenTrue);
      literalsOf(expression.whenFalse);
    } else if (ts.isParenthesizedExpression(expression)) literalsOf(expression.expression);
  };
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) check(node.text.replace(/\s+/g, " "));
    else if (ts.isJsxAttribute(node) && PROPS.has(node.name.getText())) {
      const init = node.initializer;
      if (init && ts.isStringLiteral(init)) check(init.text);
      else if (init && ts.isJsxExpression(init) && init.expression) literalsOf(init.expression);
    } else if (ts.isPropertyAssignment(node) && PROPS.has(nameOf(node.name) ?? "")) literalsOf(node.initializer);
    else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "announce" && node.arguments[0]) literalsOf(node.arguments[0]);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

describe("menu words", () => {
  it("leaves no English literal in the menus", () => {
    const left: string[] = [];
    for (const path of [...AREAS.flatMap(files), ...FILES.flatMap(topFiles)]) {
      for (const text of findings(path)) {
        if (!ALLOWED.some((a) => a.file.test(path) && (a.text === "*" || a.text === text))) left.push(`${relative("", path)}: ${JSON.stringify(text)}`);
      }
    }
    expect(left).toEqual([]);
  });
  it("keeps no allow-list entry that matches nothing", () => {
    const all = [...AREAS.flatMap(files), ...FILES.flatMap(topFiles)];
    const stale = ALLOWED.filter((a) => !all.some((p) => a.file.test(p) && findings(p).some((text) => a.text === "*" || a.text === text)));
    expect(stale.map((a) => a.file.source)).toEqual([]);
  });
});
