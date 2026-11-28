// The save fixtures of The City of Ulfast (vengeance-of-mordor cycle part 5), written into src/campaign/fixtures/the-city-of-ulfast.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `ulfast-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists are played with the scenario's golden policy (test/scenarios/the-city-of-ulfast/game.ts: all but one character quest, the players travel and engage, every Choose takes the first option).
import { ulfastIntent } from "../../../test/scenarios/the-city-of-ulfast/game.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-ulfast");

export const ulfastFixtures = async () => standaloneWonLost(say, "ulfast", { campaignId: "vengeance-of-mordor", scenarioId: "the-city-of-ulfast", seatCount: 2, answer: (state, ctx, memory) => ulfastIntent(state, ctx, memory) }, "ULFAST_SEEDS");
