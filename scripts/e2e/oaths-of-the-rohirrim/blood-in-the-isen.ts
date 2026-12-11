// The save fixtures of Blood in the Isen (oaths-of-the-rohirrim cycle part 9), written into src/campaign/fixtures/blood-in-the-isen.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `bloodisen-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The players answer as the scenario's golden policy does (test/scenarios/blood-in-the-isen/game.ts): one hero quests, the tax is paid, the Fords tokens are removed, Grimrede and then Ealdwulf are attacked, with the real cards of the saved decks played.
import { bloodisenSavedIntent } from "../../../test/scenarios/blood-in-the-isen/game.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-bloodisen");

export const bloodisenFixtures = async () => standaloneWonLost(say, "bloodisen", { campaignId: "oaths-of-the-rohirrim", scenarioId: "blood-in-the-isen", seatCount: 2, answer: bloodisenSavedIntent }, "BLOODISEN_SEEDS");
