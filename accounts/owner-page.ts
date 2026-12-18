// The owner's statistics page (routes-owner.ts): the one account server page with a script. It holds the stats Worker's read and the names of the ids in it as JSON, and the bundled script
// (owner-client.generated.ts) draws the dashboard from them in the browser (owner-tabs.ts). The Content-Security-Policy runs that one script, by a nonce made for each answer, and loads nothing
// from another origin; the JSON is a data block, which runs nothing, with every `<` written as `\u003c`, so no value can close the block.
import { BASE } from "./http.ts";
import { OWNER_CLIENT } from "./owner-client.generated.ts";
import { OWNER_STYLE } from "./owner-style.ts";
import type { OwnerData } from "./owner-state.ts";

/** The script a nonce lets run, and the faces from this server. No form, no frame, no other origin. */
export function ownerCsp(nonce: string): string {
  return `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; font-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'`;
}

/** JSON that is safe inside a `<script type="application/json">` block. */
export function jsonBlock(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function ownerPage(data: OwnerData): Response {
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="robots" content="noindex">' +
    `<title>Statistics · Middle-earth Player</title><style>${OWNER_STYLE}</style></head><body><div id="owner-app"><p class="note">Drawing the statistics…</p></div>` +
    "<noscript><p>This page needs JavaScript to draw the statistics.</p></noscript>" +
    `<script id="owner-data" type="application/json">${jsonBlock(data)}</script><script nonce="${nonce}">${OWNER_CLIENT.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
  return new Response(html, { headers: { ...BASE, "content-type": "text/html; charset=utf-8", "content-security-policy": ownerCsp(nonce), "x-frame-options": "DENY" } });
}
