// The web's spotlight canvas made anew when the browser drops its graphics context (spotlight/held-layer.tsx). The canvas stays mounted for the whole
// game, idle between attacks, so it is the one a page past the browser's limit of live WebGL contexts loses first; a GPU reset loses it too. A context
// the browser dropped for the limit does not come back, and the canvas then draws nothing: every attack after it played unseen until Attack replays
// was turned off and on. Web-only: held-layer.tsx is its one importer.

// How long after the loss the canvas is checked: a GPU reset restores its contexts by then, and a canvas whose context came back is kept.
export const LOST_CONTEXT_RETRY_MS = 1000;

type Gl = { isContextLost: () => boolean };
type CanvasLike = { getContext: (kind: string) => unknown };

/** Whether the WebGL context of `canvas` is lost or missing. The kind the canvas has is handed back; any other kind is null. */
export function contextLost(canvas: CanvasLike): boolean {
  const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as Gl | null;
  return gl == null || gl.isContextLost();
}

/**
 * Calls `renew` once the WebGL context of a canvas inside the element with the id `hostId` is lost and has not come back after
 * LOST_CONTEXT_RETRY_MS. The loss event does not bubble, so the document hears it in its capture phase. Returns the unsubscribe.
 */
export function watchLostContext(hostId: string, renew: () => void): () => void {
  if (typeof document === "undefined") return () => undefined;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const hostOf = (): HTMLElement | null => document.getElementById(hostId);
  const check = () => {
    timer = null;
    const canvas = hostOf()?.querySelector("canvas");
    if (canvas && contextLost(canvas)) renew();
  };
  const onLost = (event: Event) => {
    const host = hostOf();
    if (!host || !(event.target instanceof Node) || !host.contains(event.target)) return;
    timer ??= setTimeout(check, LOST_CONTEXT_RETRY_MS);
  };
  document.addEventListener("webglcontextlost", onLost, true);
  return () => {
    document.removeEventListener("webglcontextlost", onLost, true);
    if (timer != null) clearTimeout(timer);
  };
}
