// Rules: emce.achievement-list, emce.achievements-campaign-only, dcce.achievement-list, dcce.achievements-campaign-only (data/rules/entries.json).
// The achievements the two campaign booklets print (docs/plans/achievements-and-feats.md, The printed achievement lists): the build cuts one entry for each
// "☐ Name: text" of the four spans, in the printed order, with the name and the text as printed. The only change to the extracted text is joining its lines and
// putting back the hyphen the extraction drops at a line break (REPAIRS). Pure.
import type { RuleEntry } from "../../../src/catalog/rule-entry.ts";

export type AchievementEntry = {
  id: string;
  // The booklet's rules document: "emce" or "dcce".
  list: string;
  // "list" for the booklet's list, "campaign" for its Campaign-only Achievements.
  part: "list" | "campaign";
  // The place in the printed order, from 1, within the booklet's whole list.
  order: number;
  name: string;
  text: string;
};

// The spans each booklet's list is cut from, in printed order, and the part each is.
const SPANS: readonly { span: string; list: string; part: AchievementEntry["part"] }[] = [
  { span: "emce.achievement-list", list: "emce", part: "list" },
  { span: "emce.achievements-campaign-only", list: "emce", part: "campaign" },
  { span: "dcce.achievement-list", list: "dcce", part: "list" },
  { span: "dcce.achievements-campaign-only", list: "dcce", part: "campaign" },
];

// A hyphen the PDF text lost where a line broke on it (the same word is hyphenated whole elsewhere in the booklet).
const REPAIRS: readonly [string, string][] = [
  ["shipobjective", "ship-objective"],
  ["Dreamchaser", "Dream-chaser"],
];

// A printed name that holds a colon.
const COLON_NAMES: readonly string[] = ["Seek and Destroy 2: Electric Boogaloo"];

// The id's prefix is the booklet's campaign, so an achievement id is never read as a rule id (`emce.`, `dcce.`).
const CAMPAIGN_OF: Readonly<Record<string, string>> = { emce: "ered-mithrin", dcce: "dream-chaser" };

const slugOf = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

function splitName(chunk: string): { name: string; text: string } | null {
  const known = COLON_NAMES.find((name) => chunk.startsWith(`${name}: `));
  if (known) return { name: known, text: chunk.slice(known.length + 2) };
  const match = /^([^:]{2,60}): (\S[\s\S]*)$/.exec(chunk);
  return match ? { name: match[1] as string, text: match[2] as string } : null;
}

/** The achievements of the four spans, in printed order. */
export function buildAchievements(entries: readonly RuleEntry[]): AchievementEntry[] {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const out: AchievementEntry[] = [];
  const seen = new Set<string>();
  for (const { span, list, part } of SPANS) {
    const entry = byId.get(span);
    if (!entry) throw new Error(`${span} is not in data/rules/index.json`);
    for (const piece of entry.text.split("☐").slice(1)) {
      // A stray glyph of the PDF (a lone "C") sits after a blank line, never inside an achievement.
      const chunk = (piece.split(/\n\s*\n/)[0] ?? "").replace(/\s*\n\s*/g, " ").trim();
      const parts = splitName(chunk);
      if (!parts) continue;
      let text = parts.text;
      for (const [broken, whole] of REPAIRS) text = text.replaceAll(broken, whole);
      const id = `${CAMPAIGN_OF[list] ?? list}.${slugOf(parts.name)}`;
      if (seen.has(id)) throw new Error(`${id} is printed twice`);
      seen.add(id);
      out.push({ id, list, part, order: out.filter((one) => one.list === list).length + 1, name: parts.name, text });
    }
  }
  return out;
}
