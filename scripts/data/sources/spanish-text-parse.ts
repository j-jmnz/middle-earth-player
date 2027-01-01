import { decodeEntities, mended, recordOf } from "./spanish-match.ts";

// The card text of one record of Susurros del Bosque Viejo (spanish-text.ts): the hover text's traits line and text blocks, in the marks our English text uses (`<b>`, `<i>`, `[willpower]`, one ability a line).
// A card has a text block and a shadow block (encounter), a side A and a side B block (quest), or one block (player). No word, number or symbol is corrected or guessed here: only a bold or italic tag
// typed wrong is mended. What the parser does not know stays in the text, and a check of the build holds the card back (scripts/data/spanish/checks.ts).

export type SpanishText = { name: string; nameB: string; traits: string; blocks: string[]; errata: boolean };
export type Folder = "player" | "encounter";
/** A kept record: our code, the folder of the site it stands in, and its parsed words. */
export type SpanishTextRow = { code: string; folder: Folder } & SpanishText;

// An icon of the text is an empty span whose class names it. The unique mark stands in no English text, so it is dropped with the other tags of a name.
const ICON = /<span class=(['"])(?:icon )?icon-([a-z-]+)\1(?: title=(['"])[^'"]*\3)?>\s*<\/span>/gi;

const ICON_WORD = /\[(willpower|attack|defense|defence|threat|lore|leadership|tactics|spirit|baggins|fellowship)\]/gi;

// The label a lost opening tag stood before: the words from the line's start (or a sentence's) to a colon.
const LABEL = /(^|[.\]] )([\p{L}][\p{L} ]{0,40}:)$/u;

/**
 * A line with each `<b>` and `<i>` closed: a second opening tag of a kind is its closing one, `</>` closes the last, a closing tag with no opening one gets it back before its label ("Sombra:</b>")
 * and is dropped elsewhere, and an opening one never closed is closed after its label or dropped.
 */
export function balanced(line: string): string {
  const parts = line.split(/(<\/?[bi]>|<\/>)/);
  const open: { tag: string; at: number }[] = [];
  for (let at = 1; at < parts.length; at += 2) {
    const part = parts[at] ?? "";
    const last = open.at(-1);
    const tag = part === "</>" ? (last?.tag ?? "") : part.charAt(part.length - 2);
    const closes = part.startsWith("</") || open.some((item) => item.tag === tag);
    if (closes && last?.tag === tag) {
      open.pop();
      parts[at] = `</${tag}>`;
    } else if (closes) {
      const before = parts[at - 1] ?? "";
      const label = LABEL.test(before);
      parts[at - 1] = label ? before.replace(LABEL, `$1<${tag}>$2`) : before;
      parts[at] = label ? `</${tag}>` : "";
    } else open.push({ tag, at });
  }
  for (const { tag, at } of open) {
    const after = parts[at + 1] ?? "";
    const label = /^\s*[\p{L}][\p{L} ]{0,40}:/u.exec(after)?.[0];
    if (label === undefined) parts[at] = "";
    else parts[at + 1] = `${label}</${tag}>${after.slice(label.length)}`;
  }
  return parts.join("");
}

/** One block's HTML as marked text: a paragraph or a break is a line, struck text is gone, and `errata` spans keep their words. */
function markedText(html: string): string {
  const marked = html
    .replace(/<(strike|s)>.*?<\/\1>/gis, "")
    .replace(/<(\/?)strong>/gi, "<$1b>")
    .replace(/<(\/?)em>/gi, "<$1i>")
    // A bold tag typed wrong ("<b<rasgo</b>", "<b.Respuesta:</b>") is the bold word it stands around.
    .replace(/<b[<.]([^<>]*)<\/b>/gi, "<b>$1</b>")
    .replace(ICON, (_, __, icon: string) => (icon === "unique" ? "" : `[${icon.toLowerCase()}]`))
    .replace(/<span (?:class="errata"|style="[^"]*")>(.*?)<\/span>/gis, "$1")
    // A few records type an icon as its word in brackets ("[Leadership]").
    .replace(ICON_WORD, (_, word: string) => `[${word.toLowerCase().replace("defence", "defense")}]`)
    .replace(/<\/?(b|i)>/gi, (tag) => tag.toLowerCase())
    // A paragraph's tag, whole or typed wrong ("</p<", "<z/p>").
    .replace(/<z?\/?p\b[^<>]*>|<\/?p<?(?![\p{L}>])|<br\s*\/?>/giu, "\n");
  return (
    decodeEntities(marked)
      .split("\n")
      .map((line) =>
        balanced(line.replace(/\s+/g, " "))
          // A space inside a tag's edge stands outside it, and a tag around nothing is no tag.
          .replace(/(<[bi]>) /g, " $1")
          .replace(/ (<\/[bi]>)/g, "$1 ")
          .replace(/<([bi])>\s*<\/\1>/g, " ")
          .replace(/ {2,}/g, " ")
          .trim(),
      )
      .filter((line) => line !== "")
      .join("\n")
  );
}

// A few records are a cell of a spreadsheet export: the whole text in quotation marks with each inner one doubled, or a mark left alone on a line.
function unquoted(block: string): string {
  const [, inner, stop = ""] = /^"(.*)"(\.?)$/s.exec(block) ?? [];
  const text = inner !== undefined && !inner.replaceAll('""', "").includes('"') ? `${inner.replaceAll('""', '"')}${inner.endsWith(".") || inner.endsWith('."') ? "" : stop}` : block;
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && line !== '"')
    .join("\n");
}

/** Reads the hover text of a code (`textout` of the site's answer), or null when it has no card. */
export function textOf(hover: string): SpanishText | null {
  const record = recordOf(hover);
  if (!record) return null;
  const html = mended(hover);
  const traits = markedText(/class="cardpanel-traits">(.*?)<\/div>/s.exec(html)?.[1] ?? "").replace(/<\/?[bi]>/g, "");
  const blocks = [...html.matchAll(/<div class="cardtext"[^>]*>(.*?)<\/div>/gs)].map((match) => unquoted(markedText(match[1] ?? "")));
  return { name: record.name, nameB: record.nameB, traits, blocks, errata: /class="errata"|<strike>|<s>/i.test(html) };
}
