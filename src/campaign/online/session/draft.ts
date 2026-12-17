// The one way the session's handlers build a result: the new session and the effects, with no move to animate (docs/architecture.md, Online session). Pure.
import type { Draft, Session } from "./types.ts";

export const draft = (session: Session, ...effects: Draft["effects"]): Draft => ({ session, effects, moves: [] });
