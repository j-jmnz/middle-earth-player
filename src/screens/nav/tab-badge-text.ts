/** The number a tab's badge shows: "9+" past nine, so the disc stays round. */
export const badgeText = (count: number): string => (count > 9 ? "9+" : String(count));
