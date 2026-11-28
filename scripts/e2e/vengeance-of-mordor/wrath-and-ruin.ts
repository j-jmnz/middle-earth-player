// The save fixtures of Wrath and Ruin (vengeance-of-mordor cycle part 4), written into src/campaign/fixtures/wrath-and-ruin.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `ruin-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists are played with the scenario's golden policy (test/scenarios/wrath-and-ruin/game.ts: all but one character quest, the players travel and engage, every Choose takes the first option).
import { ruinIntent } from "../../../test/scenarios/wrath-and-ruin/game.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-ruin");

export const ruinFixtures = async () => standaloneWonLost(say, "ruin", { campaignId: "vengeance-of-mordor", scenarioId: "wrath-and-ruin", seatCount: 2, answer: (state, ctx, memory) => ruinIntent(state, ctx, memory) }, "RUIN_SEEDS");
