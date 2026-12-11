// The booklets' lists (docs/brief.md, Feats), apart from the achievements' text so the data build, which writes that text, can read them without it.

/** A booklet's list: its id (the booklet's rules document), the campaign it belongs to, its name and the seal the screen draws (a picture of assets/images/feats). */
export type PrintedList = { id: string; campaignId: string; name: string; seal: string };

export const PRINTED_LISTS: readonly PrintedList[] = [
  { id: "emce", campaignId: "ered-mithrin", name: "Ered Mithrin", seal: "seal-ered-mithrin" },
  { id: "dcce", campaignId: "dream-chaser", name: "Dream-chaser", seal: "seal-dream-chaser" },
];
