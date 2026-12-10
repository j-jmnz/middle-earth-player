// The two OAuth providers (docs/architecture.md, Accounts). The Worker does the code exchange, so the client secret is a Worker secret and no build holds one. Google asks for `openid`
// and `email`, Discord for `identify`. What a provider answers is read once: the id is stored with the provider's name, the label (the email or the Discord name) only goes to the device.
import type { Env } from "./env.ts";

export const PROVIDERS = ["google", "discord"] as const;
export type Provider = (typeof PROVIDERS)[number];

export const isProvider = (value: string): value is Provider => (PROVIDERS as readonly string[]).includes(value);

/** What a provider says about the player: its id for them, and the text the Saves page shows. */
export interface Identity {
  providerId: string;
  label: string;
}

const GOOGLE_AUTHORIZE = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const DISCORD_AUTHORIZE = "https://discord.com/oauth2/authorize";
const DISCORD_TOKEN = "https://discord.com/api/v10/oauth2/token";
const DISCORD_ME = "https://discord.com/api/v10/users/@me";

interface Credentials {
  id: string;
  secret: string;
}

/** The client id and secret of a provider, or null while either is unset (the sign-in then answers 503). */
export function credentialsOf(env: Env, provider: Provider): Credentials | null {
  const id = provider === "google" ? env.GOOGLE_CLIENT_ID : env.DISCORD_CLIENT_ID;
  const secret = provider === "google" ? env.GOOGLE_CLIENT_SECRET : env.DISCORD_CLIENT_SECRET;
  return id && secret ? { id, secret } : null;
}

/** The provider's page the browser is sent to, which comes back to `redirectUri` with the `state` and a code. */
export function authorizeUrl(provider: Provider, clientId: string, redirectUri: string, state: string): string {
  const url = new URL(provider === "google" ? GOOGLE_AUTHORIZE : DISCORD_AUTHORIZE);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", provider === "google" ? "openid email" : "identify");
  url.searchParams.set("state", state);
  // Each sign-in asks which account: a player with two Google accounts does not get the wrong one without being asked.
  if (provider === "google") url.searchParams.set("prompt", "select_account");
  return url.toString();
}

function form(values: Record<string, string>): RequestInit {
  return { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" }, body: new URLSearchParams(values) };
}

const text = (value: unknown): string | null => (typeof value === "string" && value.length > 0 ? value : null);

/** The claims of a JWT's payload, unverified: Google's id token comes straight from its token endpoint over TLS, which is the check OpenID Connect allows (core 3.1.3.7). */
function claimsOf(token: string): Record<string, unknown> | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const bytes = Uint8Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function google(credentials: Credentials, code: string, redirectUri: string, now: number): Promise<Identity | null> {
  const response = await fetch(GOOGLE_TOKEN, form({ code, client_id: credentials.id, client_secret: credentials.secret, redirect_uri: redirectUri, grant_type: "authorization_code" }));
  if (!response.ok) return null;
  const idToken = text(((await response.json()) as { id_token?: unknown }).id_token);
  const claims = idToken ? claimsOf(idToken) : null;
  if (!claims) return null;
  // The audience is this app and the issuer is Google; a token that is expired or for another app is not used.
  const exp = typeof claims["exp"] === "number" ? claims["exp"] : 0;
  if (claims["aud"] !== credentials.id || !GOOGLE_ISSUERS.includes(String(claims["iss"])) || exp * 1000 < now) return null;
  const providerId = text(claims["sub"]);
  return providerId ? { providerId, label: text(claims["email"]) ?? "Google account" } : null;
}

async function discord(credentials: Credentials, code: string, redirectUri: string): Promise<Identity | null> {
  const response = await fetch(DISCORD_TOKEN, form({ code, client_id: credentials.id, client_secret: credentials.secret, redirect_uri: redirectUri, grant_type: "authorization_code" }));
  if (!response.ok) return null;
  const accessToken = text(((await response.json()) as { access_token?: unknown }).access_token);
  if (!accessToken) return null;
  const me = await fetch(DISCORD_ME, { headers: { authorization: `Bearer ${accessToken}` } });
  if (!me.ok) return null;
  const user = (await me.json()) as { id?: unknown; username?: unknown; global_name?: unknown };
  const providerId = text(user.id);
  return providerId ? { providerId, label: text(user.global_name) ?? text(user.username) ?? "Discord account" } : null;
}

/** The identity a code stands for, or null when the provider refuses the code or answers what this reads cannot use. */
export function exchange(provider: Provider, credentials: Credentials, code: string, redirectUri: string, now: number): Promise<Identity | null> {
  return provider === "google" ? google(credentials, code, redirectUri, now) : discord(credentials, code, redirectUri);
}
