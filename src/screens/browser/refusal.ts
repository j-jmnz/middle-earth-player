// How a refused browser travels from the open to the screen (docs/architecture.md, Web app): the open fails with a message (open-databases.canvaskit.ts), the root layout hands the message
// to the database error screen, and that screen shows the browser screen for it, as it shows the other-tab screen for its own message (data/web/other-tab.tsx). The verdict is in the message, so the
// screen reads its prop and no module state.
import type { Verdict } from "../../ui/web/browser-check";

const PREFIX = "browser-refused:";

type Refused = Extract<Verdict, { kind: "in-app" | "cannot-run" }>;

/** The failure's message for a browser the app does not open in. */
export function refusalMessage(verdict: Refused): string {
  return `${PREFIX}${JSON.stringify(verdict)}`;
}

/** The verdict a failure's message carries, or null for any other failure. */
export function refusalOf(message: string): Refused | null {
  if (!message.startsWith(PREFIX)) return null;
  try {
    const verdict = JSON.parse(message.slice(PREFIX.length)) as Refused;
    return verdict.kind === "in-app" || verdict.kind === "cannot-run" ? verdict : null;
  } catch {
    return null;
  }
}
