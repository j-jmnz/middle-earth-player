// What Join with a code does with a text (docs/architecture.md, Online session, The short code): a link or the long code opens the table at once; a short code asks the account server which table holds it (needs a sign-in, and a
// wrong one counts against the wrong-code limit); anything else is no code. The ask is the account module's; this decides and words the outcome. A table's block or fullness is never told here: the join ticket answers that.
import { joinTargetOf } from "../../../campaign/online";
import { resolveShortCode } from "../../account/api";
import type { AccountIo } from "../../account/io";
import { joinLimited } from "./words";
import { wordsNow } from "../../../ui/words";

export type JoinOutcome = { kind: "open"; code: string } | { kind: "say"; line: string };

/** The room to open, or the line that says why not. `signedIn` is whether a short code may be asked; `io` is the account's. */
export async function joinWith(text: string, signedIn: boolean, io: AccountIo): Promise<JoinOutcome> {
  const target = joinTargetOf(text);
  if (target === null) return { kind: "say", line: wordsNow().onInJoinBad };
  if (target.kind === "room") return { kind: "open", code: target.code };
  if (!signedIn) return { kind: "say", line: wordsNow().onInJoinSignIn };
  const answer = await resolveShortCode(io, target.code);
  if (answer.ok) return { kind: "open", code: answer.value };
  const { reason, retryAfter } = answer.refusal;
  if (reason === "not_found") return { kind: "say", line: wordsNow().onInJoinNoTable };
  if (reason === "rate_limited") return { kind: "say", line: joinLimited(retryAfter ?? 60) };
  return { kind: "say", line: wordsNow().onInJoinFailed };
}
