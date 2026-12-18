// The sides of a scenario's quest cards as the briefing's and the campaign setup's previews show them (scenario-cards.tsx, campaign-cards.tsx). Pure, so a test reads it.
import { wordsNow, type Words } from "../../ui/words";

/** The quest cards in stage order, each on side A then side B, labelled "Stage 1A", "Stage 1B". */
export function questSides(stages: readonly string[], w: Words = wordsNow()): { code: string; side: "A" | "B"; label: string }[] {
  return stages.flatMap((code, at) => [
    { code, side: "A" as const, label: w.qaStageSide({ at: at + 1, side: "A" }) },
    { code, side: "B" as const, label: w.qaStageSide({ at: at + 1, side: "B" }) },
  ]);
}
