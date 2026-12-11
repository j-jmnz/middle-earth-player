// Paints the share card's draw list onto a Skia canvas, op by op, in list order (campaign/feats/share/ops.ts). The phone, the web and the desktop run this same file;
// the web imports it only once CanvasKit is ready (draw-share-card.canvaskit.ts). The pictures and fonts come in as `PaintKit`, so this file loads nothing and releases nothing.
import { BlurStyle, FilterMode, MipmapMode, PaintStyle, Skia, type SkCanvas, type SkFont, type SkImage, type SkPaint } from "@shopify/react-native-skia";

import { DIMMED_ALPHA, type FontRole, type Op } from "../../../campaign/feats/share/layout.ts";
import { glyphRun, leftEdge } from "./card-text.ts";

/** What the ops draw with. A picture that is null is left out of the card (a missing badge leaves the space empty). */
export type PaintKit = {
  font: (role: FontRole, size: number) => SkFont;
  ground: (look: string, size: string) => SkImage | null;
  badge: (source: "feat" | "printed", key: string) => SkImage | null;
};

function drawPicture(canvas: SkCanvas, image: SkImage, x: number, y: number, width: number, height: number, paint?: SkPaint): void {
  canvas.drawImageRectOptions(image, Skia.XYWHRect(0, 0, image.width(), image.height()), Skia.XYWHRect(x, y, width, height), FilterMode.Linear, MipmapMode.None, paint);
}

// A paint is made for one op and released at its end, so a card leaves none behind.
function withPaint(draw: (paint: SkPaint) => void): void {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  draw(paint);
  paint.dispose();
}

export function paintOps(canvas: SkCanvas, ops: readonly Op[], kit: PaintKit): void {
  for (const op of ops) {
    if (op.op === "ground") {
      const image = kit.ground(op.look, op.size);
      if (image) drawPicture(canvas, image, op.x, op.y, op.width, op.height);
    } else if (op.op === "shadow") {
      // The op's box as an ellipse at the offset, blurred; the sigma is the op's blur in pixels.
      withPaint((paint) => {
        paint.setColor(Skia.Color(op.color));
        const blur = Skia.MaskFilter.MakeBlur(BlurStyle.Normal, op.blur, true);
        paint.setMaskFilter(blur);
        canvas.drawOval(Skia.XYWHRect(op.x + op.dx, op.y + op.dy, op.width, op.height), paint);
        blur.dispose();
      });
    } else if (op.op === "badge") {
      const image = kit.badge(op.source, op.badge);
      if (image && op.dimmed === true) {
        // A feat not earned: the same picture at the dimmed opacity.
        withPaint((paint) => {
          paint.setAlphaf(op.alpha ?? DIMMED_ALPHA);
          drawPicture(canvas, image, op.x, op.y, op.size, op.size, paint);
        });
      } else if (image) {
        drawPicture(canvas, image, op.x, op.y, op.size, op.size);
      }
    } else if (op.op === "line") {
      withPaint((paint) => {
        paint.setColor(Skia.Color(op.color));
        paint.setStyle(PaintStyle.Stroke);
        paint.setStrokeWidth(op.width);
        canvas.drawLine(op.x1, op.y1, op.x2, op.y2, paint);
      });
    } else {
      const font = kit.font(op.role, op.size);
      const run = glyphRun(font, op.text, op.letterSpacing);
      withPaint((paint) => {
        paint.setColor(Skia.Color(op.color));
        canvas.drawGlyphs(run.ids, run.positions, leftEdge(op.x, run.width, op.align), op.y, font, paint);
      });
    }
  }
}
