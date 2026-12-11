// The share card's draw list (leaf of src/campaign/feats/share: imports only files of this folder). Plain JSON data, no functions, so the phone
// drawer and the server's Worker run the same list. Coordinates are canvas pixels with the origin at the top left.

/** The font roles a text op names; the drawer maps each to a font file (display: Marcellus SC; body, bodySemi, bodyBold: Barlow Semi Condensed). */
export type FontRole = "display" | "body" | "bodySemi" | "bodyBold";
export type Look = "light" | "dark";
export type SizeName = "post" | "story";
export type Align = "left" | "centre" | "right";

/** Width in pixels of one line of text in a role, at a size and a letter spacing. The drawer gives real font metrics; tests give a fake. */
export type Measure = (text: string, role: FontRole, sizePx: number, letterSpacingPx: number) => number;

/** The ground picture of a look and size, drawn over the whole canvas. */
export type GroundOp = { op: "ground"; look: Look; size: SizeName; x: number; y: number; width: number; height: number };
/** The soft shadow under the badge: an ellipse in the box, offset by dx and dy, blurred by `blur`, in `color` (an rgba string). The layout has already shrunk the badge's box to the ellipse's. */
export type ShadowOp = { op: "shadow"; x: number; y: number; width: number; height: number; dx: number; dy: number; blur: number; color: string };
/** The badge's picture in a square box. `badge` is the key the caller gave in the fields; `source` says whether it is a feat's picture or a list's seal. `dimmed` draws it faded, for a feat not earned on a family card. */
export type BadgeOp = { op: "badge"; source: "feat" | "printed"; badge: string; x: number; y: number; size: number; dimmed?: boolean; /** The opacity of a dimmed badge; the drawer's DIMMED_ALPHA when unset. */ alpha?: number };
export type LineOp = { op: "line"; x1: number; y1: number; x2: number; y2: number; width: number; color: string };
/** One line of text. `y` is the baseline. `x` is the left edge, the centre or the right edge, by `align`. The string is already in its case. */
export type TextOp = {
  op: "text";
  text: string;
  role: FontRole;
  size: number;
  color: string;
  x: number;
  y: number;
  maxWidth: number;
  align: Align;
  letterSpacing: number;
};

export type Op = GroundOp | ShadowOp | BadgeOp | LineOp | TextOp;
