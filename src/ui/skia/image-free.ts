// Freeing a web image later (web-shims.ts). Pure, so a test reads it.
// An image disposed on the web frees its memory at once (CanvasKit is not reference counted), and the Skia scene that drew it is replaced a few
// tasks after the React commit that dropped it, so a disposed picture was drawn once more ("Cannot pass deleted object"). A disposed image is
// freed after this long (ms), then two frames later: a scene's animation is stopped in a frame, and frames pause while the window is hidden or
// the computer is busy as timers go on, so after the time alone the first frame back could still draw the old scene.
export const IMAGE_FREE_MS = 500;

/**
 * Calls `dispose` of `image` once, after `wait` has run IMAGE_FREE_MS and `nextFrame` has given two frames: the first replaces the old scene, the
 * second is after everything the first drew. A second call while one waits does nothing.
 */
export function deferDispose(
  wait: (callback: () => void, ms: number) => unknown,
  nextFrame: (callback: () => void) => unknown,
  image: { [Symbol.dispose](): void },
  waiting: WeakSet<object>,
): void {
  if (waiting.has(image)) return;
  waiting.add(image);
  wait(() => nextFrame(() => nextFrame(() => image[Symbol.dispose]())), IMAGE_FREE_MS);
}
