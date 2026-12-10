// The save fixtures of Mustering of the Rohirrim (oaths-of-the-rohirrim cycle part 8), written into src/campaign/fixtures/mustering-of-the-rohirrim.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `rohirrim-lost` is the first seed whose game loses because the Massing deck was empty,
// parked on the loss (its Defeat sheet names it). A cycle has no log and no earlier part. There is no won fixture: none is searched for (docs/architecture.md, Tests).
// The players answer as the scenario's golden policy does (test/scenarios/mustering-of-the-rohirrim/game.ts) with every token taken, so the game is lost when the Massing deck runs dry, with the real cards of the saved decks played.
import { rohirrimSavedIntent } from "../../../test/scenarios/mustering-of-the-rohirrim/game.ts";
import { createLog } from "../../log.ts";
import { firstStandaloneSeed } from "../seed-kit.ts";

const say = createLog("e2e-rohirrim");

export const rohirrimFixtures = async () => {
  const lost = firstStandaloneSeed(say, { campaignId: "oaths-of-the-rohirrim", scenarioId: "mustering-of-the-rohirrim", seatCount: 2, answer: rohirrimSavedIntent }, "ROHIRRIM_SEEDS", (state) => state.lost && (state.lossReason ?? "").includes("Massing deck"), "rohirrim-lost");
  return lost ? { "rohirrim-lost": lost } : {};
};
