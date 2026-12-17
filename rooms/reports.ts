// A seat's fault report (docs/architecture.md, Room server, Fault report): the room takes it from a seat, once for each fault, and hands it to the account server through the `report` effect. The room
// keeps no copy and reads none of it: it is the report the player chose to send. Pure.
import { MAX_REPORTS_PER_SEAT, type FaultReportMessage } from "../src/campaign/online/protocol/index.ts";
import { refuse, result, type Ctx } from "./out.ts";
import type { Result } from "./types.ts";
import { sendTo, withHead } from "./view.ts";

/** The key of a fault in the seat's list of reported ones. */
const keyOf = (seat: number, fault: FaultReportMessage["faults"][number]): string => `${seat}:${fault.kind}:${fault.n ?? "-"}`;

/** A report from a seat: refused from a spectator, before the deal, when every fault in it was reported before, and past the seat's limit for the room. */
export function onReport({ room, head, socket, conn }: Ctx, message: { report: FaultReportMessage }): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (head.phase !== "playing" && head.phase !== "over") return refuse(room, socket, "not_started");
  const kept = head.reported ?? [];
  const keys = message.report.faults.map((fault) => keyOf(conn.seat ?? 0, fault));
  const fresh = keys.filter((key) => !kept.includes(key));
  if (fresh.length === 0) return refuse(room, socket, "no_change");
  if (kept.filter((key) => key.startsWith(`${conn.seat}:`)).length + fresh.length > MAX_REPORTS_PER_SEAT) return refuse(room, socket, "rate");
  const next = withHead(room, { reported: [...kept, ...fresh] });
  return result(next, sendTo(socket, { type: "reported" }), [{ type: "report", publicId: conn.publicId, report: message.report }]);
}
