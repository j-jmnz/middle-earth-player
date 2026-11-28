// The save fixtures of Under the Ash Mountains (vengeance-of-mordor cycle part 7), written into src/campaign/fixtures/under-the-ash-mountains.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `mountains-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists are played with the scenario's golden policy (test/scenarios/under-the-ash-mountains/game.ts: all but one character quest, the players travel and engage, every Choose takes the first option).
import { mountainsIntent } from "../../../test/scenarios/under-the-ash-mountains/game.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-mountains");

export const mountainsFixtures = async () => standaloneWonLost(say, "mountains", { campaignId: "vengeance-of-mordor", scenarioId: "under-the-ash-mountains", seatCount: 2, answer: (state, ctx, memory) => mountainsIntent(state, ctx, memory) }, "MOUNTAINS_SEEDS");
