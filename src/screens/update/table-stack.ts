// Whether a game is under the screen (docs/architecture.md, Web app, Updates). Web only: the web app's update ribbon (ribbon.canvaskit.tsx) asks it. Pure, so a test reads it.

/** The root stack's route names of the tables (`table/[saveId]`, `standalone/table/[gameId]`, `online/table/[code]`). */
const TABLE_ROUTES: ReadonlySet<string> = new Set(["table/[saveId]", "standalone/table/[gameId]", "online/table/[code]"]);

/** Whether a table is anywhere in the root stack: a game stays under Rules, a card or a rule opened from it, and a reload would drop it with the rest of the stack. */
export function tableInStack(routes: readonly { name: string }[] | undefined): boolean {
  return routes?.some((route) => TABLE_ROUTES.has(route.name)) ?? false;
}
