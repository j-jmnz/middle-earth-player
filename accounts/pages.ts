// The pages the account server shows a person in a browser, all plain HTML with a strict Content-Security-Policy (no script, no other origin): the page that asks before a sign-in is handed to
// an app, the page that shows the desktop app's short code, and the page a browser route answers with when a sign-in cannot go on (the API routes answer JSON). Every value put in a page is from a
// fixed alphabet or a fixed list.
import { BASE } from "./http.ts";
import type { Provider } from "./providers.ts";

/**
 * `form-action` names the app's scheme because the answer to the Continue button is a redirect into the app. `frame-ancestors 'none'` keeps another page from framing the button.
 * No script runs and nothing loads: the page has one style rule.
 */
const CSP = "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' middleearthplayer:; frame-ancestors 'none'; base-uri 'none'";

const STYLE = "body{margin:0;min-height:100vh;display:grid;place-items:center;background:#111;color:#eee;font:1.1rem/1.5 system-ui,sans-serif;text-align:center}main{max-width:32rem;padding:1.5rem}.code{font:700 2.5rem ui-monospace,monospace;letter-spacing:.15em}button{font:inherit;padding:.6rem 1.6rem;border-radius:.4rem;border:0;background:#c9a14a;color:#111;cursor:pointer}";

function page(body: string, status = 200): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Middle-earth Player</title><style>${STYLE}</style></head><body><main>${body}</main></body></html>`;
  return new Response(html, { status, headers: { ...BASE, "content-type": "text/html; charset=utf-8", "content-security-policy": CSP, "x-frame-options": "DENY" } });
}

/** A browser route that cannot go on: the person reads one fixed line that says what to do, not a JSON error. */
export function errorPage(status: 400 | 409 | 503, line: string): Response {
  return page(`<p>${line}</p>`, status);
}

/** The lines of `errorPage`, each ending in what to do. */
export const PAGE_LINES = {
  expired: "This sign-in page expired. Go back to Middle-earth Player and start the sign-in again.",
  finished: "A sign-in for this app has finished already. Go back to Middle-earth Player and start the sign-in again.",
  invalid: "This sign-in link is not valid. Go back to Middle-earth Player and start the sign-in again.",
  unavailable: "Signing in is not available now. Go back to Middle-earth Player and try again later.",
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
    `<h1>Continue signing in?</h1><p>${who} asks to sign in with ${name}.</p><p>${permits}</p><p>Continue only if you started this sign-in yourself, a moment ago, in that app. ${care} If you did not start it, close this page. Nothing is changed.</p><p>${then}</p><form method="post" action="/continue"><input type="hidden" name="value" value="${value}"><button type="submit">Continue</button></form>`,
  );
}

/** The page of the desktop app's sign-in: the short claim code in two groups, to type on the Saves page. A refused sign-in (no code) says to start again. The code is from a fixed alphabet, so it needs no escaping. */
export function codePage(claim: string | null): Response {
  return page(claim ? `<p>Type this code on the Saves page of Middle-earth Player on your own computer.</p><p class="code">${claim.slice(0, 4)} ${claim.slice(4)}</p><p>Never give this code to another person.</p>` : "<p>The sign-in did not finish. Go back to Middle-earth Player and start it again.</p>");
}
