// The online session's state, inputs and effects (docs/architecture.md, Online session). `onlineStep` (step.ts) takes a session, an input and the time, and returns a new session and a list of effects:
// no clock, no random number and no I/O inside, and nothing here is changed after it is built (a state is kept by reference, as the reducer's are). The link (link.ts) feeds it and applies its effects.
import type { Base, ClientMessage, Deal, DigestItem, Entry, Face, Json, NextPick, OpenSpec, RoomView, Seat, ServerMessage, SignalData, StopReason } from "../protocol/index.ts";
import type { EngineStep, PlayerIntent, ReduceContext, ScenarioState } from "../../../rules/engine/reduce.ts";
import type { ExpectedState } from "../../../rules/engine/state-version.ts";
import type { ActiveScenario } from "../../replay.ts";

import type { GameName, StoredCopy } from "./copy.ts";

import type { SessionReduce } from "./engine.ts";

/** What a session is built with, and keeps. */
export interface SessionConfig {
  ctx: ReduceContext;
  /** The table a deal opens on: the engine's `startScenario` on the loadout the decks make (the briefing's code, section 9). `room` is the room's picture when the deal came with one (a guest learns the scenario from it); a table opened from a stored copy has no picture yet, so `game` names the scenario and difficulty the copy held. It may throw on a deck it cannot deal; the session then stops. */
  open: (deal: Deal, room: RoomView | null, game?: GameName) => ScenarioState;
  /** What a state copy must be for this game (`checkState`). */
  expected: ExpectedState;
  /** What this build replays on: the engine version and the game's world hash (`worldHash`, `src/campaign/world.ts`). */
  stamp: { engine: number; world: number };
  /** A random text, new for each session, so a message id is never the same as one an earlier session of this seat sent. */
  nonce: string;
  /** The room's first hello of a host that opens a table. */
  openSpec?: OpenSpec;
  /** What the table answers for the player at a state (the stops and free Responses settings, `tableAnswer` in `src/play/phases/stops.ts`), or null when it asks. The session calls it only in this seat's window, on a state the room confirmed. */
  answer?: (state: ScenarioState) => PlayerIntent | null;
  /** Folds one move that stands into the game's log, round by round (`foldRounds`, `src/play/store/log/rounds.ts`), for the table's Log. Without it the session keeps none. */
  foldRounds?: (kept: LogRounds, before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[], ctx: ReduceContext, intent: PlayerIntent) => LogRounds;
  /** The engine's checked reduce; a test swaps it to make one side differ. */
  reduce?: SessionReduce;
}

/** The engine steps of the moves that stand: the finished rounds, then the round on the table. What the table keeps beside them (`RoundNotes`, `src/play/store/log/round-notes.ts`) is its own: the session only carries it. */
export interface LogRounds {
  earlier: readonly { round: number; steps: readonly EngineStep[] }[];
  roundSteps: readonly EngineStep[];
}

/** An intent that stands in the log and can still be taken back: who sent it, the table and the rounds before it and whether it showed something hidden. */
export interface Standing {
  n: number;
  seat: Seat;
  before: ScenarioState;
  rounds: LogRounds;
  hidden: boolean;
}

/** The result of reducing one of my own intents ahead of the room's answer. */
export interface Tried {
  id: string;
  intent: PlayerIntent;
  before: ScenarioState;
  state: ScenarioState;
  steps: readonly EngineStep[];
  hidden: boolean;
}

/** A message of mine the room has not answered. Only one is out at a time: the room takes a message on the log's last number, so a second would be stale. */
export interface Pending {
  kind: "intent" | "answers" | "undo" | "control";
  ids: readonly string[];
  base: number;
  sentAt: number;
  /** What the table shows at once (a move that showed nothing hidden); null when the table waits for the room's answer. */
  after: ScenarioState | null;
  tried: readonly Tried[];
  /** Another seat's entry came first: the answer will be a refusal, and the table already shows the confirmed state. */
  dropped: boolean;
}

export type StampRelation = "same" | "older" | "newer";

/** A difference being repaired, as this client sees it. */
export interface RepairState {
  n: number;
  stage: "replay" | "state" | "check";
  /** The replay's digest of `n` was sent (stage `replay`), or the state copy was (stage `state`). */
  sent: boolean;
  since: number;
}

export interface Fault {
  kind: "difference" | "void" | "stopped" | "check" | "open" | "unread";
  n: number | null;
  reason?: string;
}

/** Why the room ended this client's place for good (the room's `refused` before it closes the socket): the link does not connect again. */
export type EndReason = "removed" | "left" | "closed" | "expired" | "full" | "no_room" | "gave" | "taken" | "ended" | "unwatched" | "spectators_off";

export interface Session {
  config: SessionConfig;
  /** The socket is open. */
  up: boolean;
  /** `joined` came on this socket. */
  joined: boolean;
  /** A `joined` came on some socket: the room exists, so a later hello carries no `open`. */
  everJoined: boolean;
  /** The seat of this client: null for a spectator or before `joined`. */
  seat: Seat | null;
  room: RoomView | null;
  deal: Deal | null;
  /** The table the log starts from: the deal's opening, or a repair's state copy. */
  start: ScenarioState | null;
  /** The number the start is after: 0 for the deal, the repair's number for a state copy. */
  startN: number;
  base: Base | null;
  /** The log after `startN`, as the room sent it, contiguous: applied entries first, then those not yet applied. */
  entries: readonly Entry[];
  /** The last number reduced into `confirmed`. */
  applied: number;
  /** The table the room's log gives, by reference: what the session sends from. */
  confirmed: ScenarioState | null;
  /** What the table shows: the confirmed table, or it with my move that the room has not answered. */
  shown: ScenarioState | null;
  /** The game as a local save keeps it (`ActiveScenario`): the intents that stand, their digests, the repair's start. */
  active: ActiveScenario | null;
  stack: readonly Standing[];
  /** The rounds of `confirmed`, from `start` on. Empty when the configuration folds none. */
  rounds: LogRounds;
  /** The digests of numbers the room has not settled, by number: kept until `checked` or `void` comes, and sent again after a reconnect. */
  tail: Readonly<Record<number, { item: DigestItem; sent: boolean }>>;
  pending: Pending | null;
  /** The applied number at which a message was refused: the table asks no automatic answer again before another entry comes. */
  held: number | null;
  /** Every page of the resume arrived. */
  resumed: boolean;
  /** The entries are being replayed from the start (a repair, a rewind or a state copy); digests and checks wait for its end. */
  rebuilding: boolean;
  stamp: StampRelation;
  /** A newer client's replay of the log: null before it ends, then whether every check matched. */
  replay: "clean" | "mismatch" | null;
  /** The replay's first mismatch (the number of the entry). */
  mismatchAt: number | null;
  /** The newer client's report was sent. */
  reported: boolean;
  /** The game's result was sent to the room (`result.ts`): a session tells it once. */
  resultSent: boolean;
  repair: RepairState | null;
  /** The state a host sent and waits to take as its start, until the room says the repair is done. */
  copySent: Base | null;
  /** The seat whose state is the game's start after a repair; null for a game that was never repaired. */
  setFrom: Seat | null;
  stop: StopReason | null;
  /** The room told this client which side must update (`refused` `protocol`). */
  mustUpdate: "app" | "room" | null;
  /** The room closed this client's place for good: the guest was removed or left, the host closed the table, the room expired, or it has no place for this account. */
  ended: EndReason | null;
  faults: readonly Fault[];
  /** The count that makes the next message id. */
  counter: number;
  /** The time of the last resume sent, for the watchdog. */
  resumeAt: number | null;
}

/** A move that came in over the network, for the table to show with its steps as it shows any intent. */
export interface Move {
  n: number;
  seat: Seat;
  intent: PlayerIntent;
  steps: readonly EngineStep[];
}

export type Input =
  /** The socket opened: the session says hello. */
  | { type: "opened" }
  /** The socket closed, or was lost. */
  | { type: "closed" }
  /** A frame of the room that is not JSON or not a message of this build's protocol: the session says so, keeps the fault for a report and the link goes on. */
  | { type: "unread"; why: "json" | "schema" }
  /** A message of the room, parsed by `ServerMessageSchema`. */
  | { type: "message"; message: ServerMessage }
  /** The player's moves. */
  | { type: "intent"; intent: PlayerIntent }
  | { type: "undo" }
  | { type: "resign" }
  | { type: "reply"; ok: boolean }
  /** A seat removes a spectator by public id (the room tells the seats who watches). */
  | { type: "removeSpectator"; publicId: string }
  | { type: "option"; option: "openHands" | "spectators"; value: boolean }
  /** The waiting room (before the deal; ignored once a game is dealt): a seat's deck and what it shows of it, its Ready mark, the host's deal and the seats' ways out. */
  | { type: "deck"; deck: Json; face: Face }
  | { type: "ready"; ready: boolean }
  | { type: "deal" }
  | { type: "leave" }
  | { type: "remove" }
  | { type: "closeTable" }
  /** A game in play (`seats.ts`): this seat is given to the other player; the other player takes it (given, or away a week) and goes on with both seats, or ends the game; a stopped table's seat says it went on alone. */
  | { type: "giveSeat" }
  | { type: "takeSeat" }
  | { type: "endTable" }
  | { type: "continueAlone" }
  /** The player opened a new waiting room for the same two players: the room tells the other seat its code. */
  | { type: "again"; code: string; pick?: NextPick }
  /** The player chose Continue on a table whose replay did not match (the update's mismatch). */
  | { type: "continue" }
  /** The player chose Send report on a table with a fault. */
  | { type: "report" }
  /** What the seat shows the other connections (`signals.ts`): sent as it is, and dropped when the room could not use it. */
  | { type: "signal"; data: SignalData }
  /** A slice of the replay: the session reduces entries until `shouldYield` says the frame is spent. */
  | { type: "work"; shouldYield: () => boolean }
  /** The time passes: a message or a step that waits too long closes the socket. */
  | { type: "tick" };

export type Effect =
  | { type: "send"; message: ClientMessage }
  /** Close the socket so the link connects again. */
  | { type: "close" }
  /** The table to show now. `moves` are the moves of the last slice that came from the room, in order, with their engine steps. */
  | { type: "show"; state: ScenarioState; moves: readonly Move[] }
  /** The copy to keep on the device (`copy.ts`). The entries are the same array as before with entries added, so a writer appends the ones after what it has. */
  | { type: "save"; copy: StoredCopy }
  /** Call `work` with the next frame. */
  | { type: "work" }
  /** The player's move did not go: why, for the dock. */
  | { type: "notice"; text: string };

export interface Result {
  session: Session;
  effects: Effect[];
}

/** A step in progress: the session so far, the effects so far and the moves from the room the table has not shown yet. */
export interface Draft extends Result {
  moves: Move[];
}

/** How long a message or a repair step may wait before the session closes the socket and connects again. */
export const STALL_MS = 15_000;
