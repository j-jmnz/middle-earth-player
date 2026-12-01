// Cloudflare's `_headers` file read the way Workers static assets read it, so `pnpm webapp smoke` serves the export with the deploy's headers: a block is a URL pattern
// (`*` matches any run of characters, a `/` included, and the whole path must match) and its indented `Name: value` lines. A header named by several matching blocks gets
// every value, joined by ", ". Pure, so a test reads it.

export type HeaderBlock = { pattern: RegExp; source: string; headers: [name: string, value: string][] };

function patternOf(source: string): RegExp {
  const escaped = source.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "(.*)");
  return new RegExp(`^${escaped}$`);
}

export function parseHeadersFile(text: string): HeaderBlock[] {
  const blocks: HeaderBlock[] = [];
  for (const line of text.split("\n")) {
    if (line.trim() === "" || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      blocks.push({ pattern: patternOf(line.trim()), source: line.trim(), headers: [] });
      continue;
    }
    const colon = line.indexOf(":");
    const block = blocks[blocks.length - 1];
    if (colon < 0 || !block) throw new Error(`a line of _headers that is no header: ${line.trim()}`);
    block.headers.push([line.slice(0, colon).trim(), line.slice(colon + 1).trim()]);
  }
  return blocks;
}

/** The headers the blocks give `pathname`, one value for each name. */
export function headersFor(blocks: readonly HeaderBlock[], pathname: string): Headers {
  const headers = new Headers();
  for (const block of blocks) {
    if (!block.pattern.test(pathname)) continue;
    for (const [name, value] of block.headers) headers.append(name, value);
  }
  return headers;
}
