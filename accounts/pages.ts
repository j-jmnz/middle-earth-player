// The pages the account server shows a person in a browser, all plain HTML with a strict Content-Security-Policy (no script, nothing from another origin): the page that asks before a sign-in is
// handed to an app, the page that shows the desktop app's short code, the page a browser route answers with when a sign-in cannot go on (the API routes answer JSON), and the owner's statistics page
// (routes-owner.ts). Every value put in a sign-in page is from a fixed alphabet or a fixed list; the owner's page puts values from the stats database in, each through `escapeHtml`. They wear the app's Carved Stone look (docs/design-system.md, Browser screens): Dark or Light by the device's setting.
import { FONT_FACES } from "./fonts.ts";
import { BASE } from "./http.ts";
import type { Provider } from "./providers.ts";

/**
 * `form-action` names the app's scheme because the answer to the Continue button is a redirect into the app. `frame-ancestors 'none'` keeps another page from framing the button.
 * No script runs: the page has one style sheet, and the only files it loads are the app's two fonts, from this server (fonts.ts).
 */
const CSP = "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; form-action 'self' middleearthplayer:; frame-ancestors 'none'; base-uri 'none'";

// The tokens are src/screens/kit/palette.js's (Ringwraiths, then Rivendell), copied: this Worker imports nothing from src/. The ground's fog and the panel are panelSurface and accentPlate
// (src/ui/surfaces.ts) written as CSS gradients and shadows, so no picture loads.
const DARK =
  "--night:#030405;--bone:#EEF2EC;--muted:#A6ADB5;--faint:#8D949B;--moon:#8FA894;--on-accent:#0C1014;--panel:linear-gradient(rgba(30,35,40,.82),rgba(12,14,17,.92));" +
  "--depth:inset 0 1px 0 rgba(238,242,236,.14),0 2px 0 #000,0 24px 50px #000,0 0 80px rgba(190,214,186,.08);--plate:linear-gradient(#EEF5EA,#B2C3AD 50%,#6C7F69);" +
  "--fog:radial-gradient(60% 30% at 85% 8%,rgba(190,214,186,.16),transparent 70%),radial-gradient(80% 22% at 20% 55%,rgba(143,168,148,.08),transparent 70%)";
const LIGHT =
  "--night:#E4DCCB;--bone:#1A1D17;--muted:#46473B;--faint:#5E5D52;--moon:#725219;--on-accent:#F7F1E3;--panel:linear-gradient(rgba(253,250,242,.92),rgba(242,236,222,.95));" +
  "--depth:inset 0 1px 0 #fff,0 22px 44px rgba(60,50,40,.22);--plate:linear-gradient(#3F5A4B,#253A2F 55%,#18271F);" +
  "--fog:radial-gradient(55% 35% at 100% 0%,rgba(255,248,224,.9),transparent 70%),linear-gradient(200deg,rgba(255,250,230,.45),transparent 40%)";

const STYLE =
  FONT_FACES +
  `:root{color-scheme:dark light;${DARK}}@media (prefers-color-scheme:light){:root{${LIGHT}}}` +
  'body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--fog),var(--night);color:var(--bone);font:400 1rem/1.45 "Barlow Semi Condensed",system-ui,sans-serif}' +
  "main{box-sizing:border-box;width:100%;max-width:28rem;padding:1.5rem}" +
  ".eyebrow{margin:0 0 1.25rem;text-align:center;font-size:.6875rem;line-height:1rem;letter-spacing:.16rem;font-weight:700;text-transform:uppercase;color:var(--moon)}" +
  "section{border-radius:20px;padding:1.75rem;background:var(--panel);box-shadow:var(--depth)}" +
  'h1{margin:0 0 1rem;font:400 1.75rem/2.125rem "Marcellus SC",serif;letter-spacing:.03em}' +
  "p{margin:0 0 .75rem;color:var(--muted)}p:last-child{margin-bottom:0}.lead{color:var(--bone)}.then{color:var(--faint)}form{margin:1.5rem 0 0}" +
  'button{width:100%;min-height:52px;border:0;border-radius:999px;background:var(--plate);color:var(--on-accent);font:400 1.0625rem "Marcellus SC",serif;letter-spacing:.075em;cursor:pointer}' +
  "button:active{filter:brightness(.92);transform:translateY(1px)}button:focus-visible{outline:2px solid var(--moon);outline-offset:3px}" +
  '.code{margin:1.25rem 0;text-align:center;font:400 2.5rem/1.2 "Marcellus SC",serif;letter-spacing:.15em;color:var(--bone)}';

/** The owner's statistics page is wider and holds tables (routes-owner.ts). */
const WIDE_STYLE =
  "main.wide{max-width:60rem}h2{margin:1.5rem 0 .5rem;font:400 1.25rem \"Marcellus SC\",serif}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}" +
  "th,td{padding:.25rem .5rem;text-align:left;border-bottom:1px solid rgba(143,168,148,.25)}th{color:var(--moon);font-weight:700}th+th,td+td{text-align:right}";

/** A page: the overline over one panel that holds `body`. */
function page(body: string, status = 200, overline = "Middle-earth Player", wide = false): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="robots" content="noindex"><title>Middle-earth Player</title><style>${STYLE}${wide ? WIDE_STYLE : ""}</style></head><body><main${wide ? ' class="wide"' : ""}><p class="eyebrow">${overline}</p><section>${body}</section></main></body></html>`;
  return new Response(html, { status, headers: { ...BASE, "content-type": "text/html; charset=utf-8", "content-security-policy": CSP, "x-frame-options": "DENY" } });
}

/** A browser route that cannot go on: the person reads one fixed line that says what to do, not a JSON error. */
export function errorPage(status: 400 | 403 | 409 | 503, line: string): Response {
  return page(`<p class="lead">${line}</p>`, status);
}

/** The lines of `errorPage`, each ending in what to do. */
export const PAGE_LINES = {
  expired: "This sign-in page expired. Go back to Middle-earth Player and start the sign-in again.",
  finished: "A sign-in for this app has finished already. Go back to Middle-earth Player and start the sign-in again.",
  invalid: "This sign-in link is not valid. Go back to Middle-earth Player and start the sign-in again.",
  unavailable: "Signing in is not available now. Go back to Middle-earth Player and try again later.",
  ownerOnly: "This page is for the project's owner only.",
  ownerUnavailable: "The owner's statistics are not available now. Try again later.",
};

const NAMES: Record<Provider, string> = { google: "Google", discord: "Discord" };

export interface Confirm {
  /** The sealed value the Continue button posts (routes-signin.ts, `proceed`). */
  value: string;
  /** Which app asks: the phone app takes the sign-in back through its link, the desktop app shows a code. */
  kind: "app" | "poll";
  provider: Provider;
  /** The sign-in adds this identity to another account (a link code was used). */
  link: boolean;
}

/**
 * What the sign-in permits, and the one question: did you start this? The code or the claim is given only by the button, a POST that needs the value in this page. A person who did not start it
 * closes the page, and nothing has changed. The desktop's code is shown on the next page, so only that kind says never to give the code away.
 */
export function confirmPage({ value, kind, provider, link }: Confirm): Response {
  const name = NAMES[provider];
  const who = kind === "app" ? "The Middle-earth Player app on a phone" : "The Middle-earth Player desktop app";
  const then = kind === "app" ? "This page then opens the app." : "The next page then shows a code to type into the app.";
  const permits = link
    ? `This adds your ${name} sign-in to the account that asked. If your ${name} sign-in has its own online save, the app asks which one to keep.`
    : "This sign-in lets that app read and replace the online save of this account.";
  const care = kind === "poll" ? "Never give the code to another person, and never continue a sign-in that another person asked you to start." : "Never continue a sign-in that another person asked you to start.";
  return page(
    `<h1>Continue signing in?</h1><p class="lead">${who} asks to sign in with ${name}.</p><p>${permits}</p><p>Continue only if you started this sign-in yourself, a moment ago, in that app. ${care} If you did not start it, close this page. Nothing is changed.</p><p class="then">${then}</p><form method="post" action="/continue"><input type="hidden" name="value" value="${value}"><button type="submit">Continue</button></form>`,
    200,
    `Middle-earth Player · ${name}`,
  );
}

/** The page of the desktop app's sign-in: the short claim code in two groups, to type on the Saves page. A refused sign-in (no code) says to start again. The code is from a fixed alphabet, so it needs no escaping. */
export function codePage(claim: string | null): Response {
  return page(claim ? `<p class="lead">Type this code on the Saves page of Middle-earth Player on your own computer.</p><p class="code">${claim.slice(0, 4)} ${claim.slice(4)}</p><p>Never give this code to another person.</p>` : '<p class="lead">The sign-in did not finish. Go back to Middle-earth Player and start it again.</p>');
}

/** The owner's statistics page (routes-owner.ts): `body` is HTML built from escaped values only. */
export function ownerPage(body: string): Response {
  return page(body, 200, "Owner statistics", true);
}

/** Text put in a page: the five characters HTML reads escaped. */
export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
