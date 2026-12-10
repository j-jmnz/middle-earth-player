// Draws the share card's PNG in the Worker: the shared layout (src/campaign/feats/share) measured by the advance table, turned into an SVG (card-svg.ts) and rasterised by resvg's WebAssembly build.
// The pictures and fonts come in as `CardAssets`, so the Worker gives its bundled bytes and a test gives files; nothing is fetched. The module starts once per isolate.
import { initWasm, Resvg } from "@resvg/resvg-wasm";

import type { ShareFields } from "../src/campaign/feats/share/fields.ts";
import { CARD_SIZES, layoutCard, type Look, type SizeName } from "../src/campaign/feats/share/layout.ts";
import { tableMeasure } from "../src/campaign/feats/share/table-measure.ts";
import { badgeName, groundName, opsToSvg, PICTURE_HOST } from "./card-svg.ts";

/** What a card is drawn with. `badge` returns a feat's picture or a list's seal by its key, or null. */
export interface CardAssets {
  /** resvg's compiled module (the Worker's `.wasm` import) or its bytes. */
  wasm: WebAssembly.Module | BufferSource;
  /** The four typefaces as files. */
  fonts: Uint8Array[];
  ground(look: Look, size: SizeName): Uint8Array | null;
  badge(key: string): Uint8Array | null;
}

/** The seal a printed achievement falls back to (src/screens/feats/share/badge-key.ts). */
const FALLBACK_SEAL = "seal-campaign";

let started: Promise<void> | null = null;

function start(wasm: CardAssets["wasm"]): Promise<void> {
  started ??= initWasm(wasm).catch((error: unknown) => {
    started = null;
    throw error;
  });
  return started;
}

/** The card as PNG bytes. Rejects when the renderer cannot start or the SVG is refused. */
export async function renderCard(fields: ShareFields, look: Look, size: SizeName, assets: CardAssets): Promise<Uint8Array> {
  await start(assets.wasm);
  const measure = tableMeasure();
  const ops = layoutCard(fields, look, size, measure);
  const pictures = new Map<string, Uint8Array>();
  const ground = assets.ground(look, size);
  if (ground) pictures.set(groundName(look, size), ground);
  for (const op of ops) {
    if (op.op !== "badge") continue;
    const file = assets.badge(op.badge) ?? (op.source === "printed" ? assets.badge(FALLBACK_SEAL) : null);
    if (file) pictures.set(badgeName(op.source, op.badge), file);
  }
  const svg = opsToSvg(ops, CARD_SIZES[size], (name) => pictures.has(name), measure);
  const resvg = new Resvg(svg, { font: { fontBuffers: assets.fonts, defaultFontFamily: "Barlow Semi Condensed" } });
  try {
    for (const href of resvg.imagesToResolve()) {
      const file = pictures.get(String(href).slice(PICTURE_HOST.length));
      if (file) resvg.resolveImage(String(href), file);
    }
    const image = resvg.render();
    try {
      return image.asPng();
    } finally {
      image.free();
    }
  } finally {
    resvg.free();
  }
}
