// Left and Right step the hand card shown large on the web and the desktop (preview/web/use-step-keys.canvaskit.ts, which metro.config.js serves there). A phone has no
// such keys: the swipe and the screen reader's adjust gesture step it.
export function useStepKeys(_step: ((by: number) => void) | null): void {}
