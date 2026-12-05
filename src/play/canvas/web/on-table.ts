// Where a pointer is on the table's canvas (hand-gestures.canvaskit.ts), for the web and the desktop.

/**
 * Where a point is on the table's canvas, or null when the table's canvas is not what is there: the canvas is the one as tall as the table's, and as wide or wider (it
 * draws under the command column too), so a sheet, the column or another canvas (the spotlight's) over it shuts the mouse out as it does a touch.
 */
export function onTable(target: EventTarget | null, clientX: number, clientY: number, canvas: { width: number; height: number }): { x: number; y: number } | null {
  if (!(target instanceof HTMLCanvasElement)) return null;
  const box = target.getBoundingClientRect();
  if (Math.abs(box.height - canvas.height) > 1 || box.width < canvas.width - 1) return null;
  return { x: clientX - box.left, y: clientY - box.top };
}
