// The save fixtures of The Glittering Caves (oaths-of-the-rohirrim cycle part 7), written into src/campaign/fixtures/the-glittering-caves.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `glittering-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The players answer as the scenario's golden policy does (test/scenarios/the-glittering-caves/game.ts): swaps that connect the map, the walk over the caves and the searches, with the real cards of the saved decks played.
import { glitteringSavedIntent } from "../../../test/scenarios/the-glittering-caves/game.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-glittering");

export const glitteringFixtures = async () => standaloneWonLost(say, "glittering", { campaignId: "oaths-of-the-rohirrim", scenarioId: "the-glittering-caves", seatCount: 2, answer: glitteringSavedIntent }, "GLITTERING_SEEDS");
