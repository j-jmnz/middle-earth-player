// The save fixtures of The Land of Sorrow (vengeance-of-mordor cycle part 8), written into src/campaign/fixtures/the-land-of-sorrow.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `sorrow-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists are played with the scenario's golden policy (test/scenarios/the-land-of-sorrow/game.ts: all but one character quest, the players travel to a Camp when one is offered, engage and attack the Wardens first, and the Captives are spared).
import { sorrowIntent } from "../../../test/scenarios/the-land-of-sorrow/game.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-sorrow");

export const sorrowFixtures = async () => standaloneWonLost(say, "sorrow", { campaignId: "vengeance-of-mordor", scenarioId: "the-land-of-sorrow", seatCount: 2, answer: (state, ctx, memory) => sorrowIntent(state, ctx, memory) }, "SORROW_SEEDS");
