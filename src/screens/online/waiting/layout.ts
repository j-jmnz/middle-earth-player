// How the waiting room's two seat tiles sit (docs/design-system.md, Online play): side by side, or one over the other where a tile would be too narrow for its name and its heroes at the text size in force. Pure.

/** The width a tile needs at the default size, in points: three hero cards, the name and the state's word. Below it (after the text and the interface scale are taken off the window) the tiles stack. */
const SIDE_BY_SIDE_FROM = 330;

export const stackSeats = (windowWidth: number, fontScale: number, uiScale: number): boolean => windowWidth / Math.max(1, fontScale, uiScale) < SIDE_BY_SIDE_FROM;
