// The sign-in's return to an online place (docs/architecture.md, Online session, The sign-in's return): a signed-out player who chose Online in a briefing, or who opened an invite link, signs in and comes back to the same place,
// `standalone/briefing/<scenario id>` or `online/<room code>`, on the web origin or under `middleearthplayer://`, with `?claim=`. The briefing returns with every choice kept: the choices it holds when the player taps
// Sign in wait here, in the tab's session storage on the web (the sign-in leaves the page and reloads it) and in memory elsewhere, keyed by the scenario, and are handed back once with the sign-in's end. The desktop signs in with a
// typed code, so no place is sent and its page stays; it keeps the choices in memory the same way. Nothing here runs while online play is not live.
import { finishSignIn, signIn, type ReturnPlace } from "../account/sign-in-run";
import type { Provider } from "../account/facts";
import type { AccountIo } from "../account/io";
import { onlinePlayLive } from "../account/host";
import { PENDING_MS, type SessionStorageLike } from "../account/pending";
import type { Say } from "../account/words";

/** What the briefing keeps across the sign-in: its choices as JSON (the next task decides the fields). */
export type ReturnChoices = Readonly<Record<string, unknown>>;

export const briefingPlace = (scenarioId: string): ReturnPlace => `briefing:${scenarioId}`;
export const lobbyPlace: ReturnPlace = "lobby";
export const roomPlace = (code: string): ReturnPlace => `room:${code}`;

const KEY = "middle-earth-player.return-choices";

type Held = { scenarioId: string; at: number; choices: ReturnChoices };

/** The choices a briefing waits to get back. One place holds one scenario's: a new `keep` replaces it. A held set older than the sign-in's own wait is dropped when it is read. */
export type ChoicesKeeper = {
  keep(scenarioId: string, choices: ReturnChoices): void;
  /** The choices of this scenario, once. */
  take(scenarioId: string): ReturnChoices | null;
  /** The choices of this scenario, left in place. */
  peek(scenarioId: string): ReturnChoices | null;
};

/** The keeper over `storage` (the tab's session storage in the web app) or, with none, memory. A storage that refuses a call (a browser that blocks it) falls back to memory for that call. */
export function choicesKeeper(storage: () => SessionStorageLike | null, now: () => number = Date.now): ChoicesKeeper {
  let memory: string | null = null;
  const read = (): string | null => {
    try {
      return storage()?.getItem(KEY) ?? memory;
    } catch {
      return memory;
    }
  };
  const write = (value: string | null): void => {
    memory = value;
    try {
      if (value === null) storage()?.removeItem(KEY);
      else storage()?.setItem(KEY, value);
    } catch {
      // The memory copy stays: the page keeps its choices unless it reloads.
    }
  };
  const held = (scenarioId: string): Held | null => {
    const raw = read();
    if (raw === null) return null;
    try {
      const row = JSON.parse(raw) as Partial<Held>;
      if (row.scenarioId !== scenarioId || typeof row.at !== "number" || typeof row.choices !== "object" || row.choices === null) return null;
      if (now() - row.at > PENDING_MS) {
        write(null);
        return null;
      }
      return { scenarioId, at: row.at, choices: row.choices };
    } catch {
      return null;
    }
  };
  return {
    keep: (scenarioId, choices) => write(JSON.stringify({ scenarioId, at: now(), choices })),
    peek: (scenarioId) => held(scenarioId)?.choices ?? null,
    take(scenarioId) {
      const found = held(scenarioId);
      if (found) write(null);
      return found?.choices ?? null;
    },
  };
}

let device: ChoicesKeeper | null = null;

/** This client's keeper: the tab's session storage where there is one (the web app), memory otherwise (the phone and the desktop). */
export function deviceChoices(): ChoicesKeeper {
  device ??= choicesKeeper(() => (typeof sessionStorage === "undefined" ? null : sessionStorage));
  return device;
}

/**
 * Starts the sign-in of a briefing's Online choice: the choices are kept first, then the provider's page opens and the browser comes back to this briefing. Returns the sentence to show when the browser could not be
 * opened, or null. Does nothing while online play is not live.
 */
export async function signInFromBriefing(io: AccountIo, provider: Provider, scenarioId: string, choices: ReturnChoices, keeper: ChoicesKeeper = deviceChoices(), live?: boolean): Promise<Say | null> {
  if (!onlinePlayLive(live)) return null;
  keeper.keep(scenarioId, choices);
  return signIn(io, provider, briefingPlace(scenarioId));
}

/** Starts the sign-in of an invite link: the browser comes back to `online/<code>`. Does nothing while online play is not live. */
export async function signInFromInvite(io: AccountIo, provider: Provider, code: string, live?: boolean): Promise<Say | null> {
  if (!onlinePlayLive(live)) return null;
  return signIn(io, provider, roomPlace(code));
}

/** Opens the provider's sign-in from the public tables' list; it returns to that list. */
export async function signInFromLobby(io: AccountIo, provider: Provider, live?: boolean): Promise<Say | null> {
  if (!onlinePlayLive(live)) return null;
  return signIn(io, provider, lobbyPlace);
}

/**
 * The briefing's end of the return: the page was opened with `?claim=`, so the sign-in finishes with it, and the choices kept for this scenario come back once when it worked. A failure leaves the choices for another try.
 * `say` is the sentence to show (the sign-in's own on a failure, none on success); `choices` is null when none were kept.
 */
export async function finishBriefingReturn(io: AccountIo, claim: string, scenarioId: string, keeper: ChoicesKeeper = deviceChoices(), live?: boolean): Promise<{ say: Say | null; choices: ReturnChoices | null }> {
  if (!onlinePlayLive(live)) return { say: null, choices: null };
  const said = await finishSignIn(io, claim);
  if (said?.failed) return { say: said, choices: keeper.peek(scenarioId) };
  return { say: null, choices: keeper.take(scenarioId) };
}

/** The invite's end of the return: the page `online/<code>` was opened with `?claim=`. */
export async function finishInviteReturn(io: AccountIo, claim: string, live?: boolean): Promise<Say | null> {
  if (!onlinePlayLive(live)) return null;
  return finishSignIn(io, claim);
}
