// The app's two faces (docs/design-system.md, Type), served by this server so its pages can wear them under a Content-Security-Policy that allows no other origin (pages.ts). The files are
// bundled as bytes (wrangler.toml, `rules`) and loaded on the first font request, not at start, so an API call and a test that imports the Worker do not load them.

/** The files by the name a page asks for. Barlow Semi Condensed at 400 for the text and 700 for the overline; Marcellus SC for the titles and the button. */
const NAMES = ["marcellus-sc.ttf", "barlow-400.ttf", "barlow-700.ttf"] as const;
export type FontName = (typeof NAMES)[number];

export function isFontName(name: string): name is FontName {
  return (NAMES as readonly string[]).includes(name);
}

/** The `@font-face` rules of the pages' style sheet. `swap` shows the page in the system face until a font arrives. */
export const FONT_FACES =
  '@font-face{font-family:"Marcellus SC";src:url(/fonts/marcellus-sc.ttf) format("truetype");font-display:swap}' +
  '@font-face{font-family:"Barlow Semi Condensed";src:url(/fonts/barlow-400.ttf) format("truetype");font-weight:400;font-display:swap}' +
  '@font-face{font-family:"Barlow Semi Condensed";src:url(/fonts/barlow-700.ttf) format("truetype");font-weight:700;font-display:swap}';

/** A font file. Unlike the other answers it may be cached: the files change only with a deploy, and a week's stale face is harmless. */
export async function fontFile(name: FontName): Promise<Response> {
  const { FONT_FILES } = await import("./font-files.ts");
  return new Response(FONT_FILES[name], {
    headers: { "content-type": "font/ttf", "cache-control": "public, max-age=604800", "x-content-type-options": "nosniff", "cross-origin-resource-policy": "same-origin" },
  });
}
