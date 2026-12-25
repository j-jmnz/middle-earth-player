// Freeing a web image later (web-shims.ts). It imports no Skia, so a test reads it.
// An image disposed on the web frees its memory at once (CanvasKit is not reference counted), and the Skia scene that drew it is replaced a few
// tasks after the React commit that dropped it, so a disposed picture was drawn once more ("Cannot pass deleted object"). A disposed image is
// freed after this long (ms), then two frames later: a scene's animation is stopped in a frame, and frames pause while the window is hidden or
// the computer is busy as timers go on, so after the time alone the first frame back could still draw the old scene.
export const IMAGE_FREE_MS = 500;

// How many holders draw each image now, the frees that wait for the last of them, and the images let go since their last wait began.
const holders = new Map<object, number>();
const owed = new Map<object, () => void>();
const released = new WeakSet<object>();

/**
 * Calls `dispose` of `image` once, after `wait` has run IMAGE_FREE_MS and `nextFrame` has given two frames: a scene replaced before then is
 * stopped in the first, and the second is after everything the first drew. An image held in that time (`holdImages`) waits the same time again
 * after its release, since the scene that held it is stopped in a frame too. A second call while one waits does nothing.
 */
export function deferDispose(
  wait: (callback: () => void, ms: number) => unknown,
  nextFrame: (callback: () => void) => unknown,
  image: { [Symbol.dispose](): void },
  waiting: WeakSet<object>,
): void {
  if (waiting.has(image)) return;
  waiting.add(image);
  const free = (): void => {
    if (holders.has(image)) owed.set(image, later);
    else if (released.delete(image)) later();
    else image[Symbol.dispose]();
  };
  const later = (): void => {
    wait(() => nextFrame(() => nextFrame(free)), IMAGE_FREE_MS);
  };
  later();
}

/** Keeps `images` from being freed while a canvas that does not own them draws them; call the answer once, when it stops. */
export function holdImages(images: Iterable<object>): () => void {
  const held = [...images];
  for (const image of held) holders.set(image, (holders.get(image) ?? 0) + 1);
  return () => {
    for (const image of held) {
      const left = (holders.get(image) ?? 0) - 1;
      if (left > 0) {
        holders.set(image, left);
        continue;
      }
      holders.delete(image);
      const free = owed.get(image);
      owed.delete(image);
      if (free) free();
      else released.add(image);
    }
  };
}
