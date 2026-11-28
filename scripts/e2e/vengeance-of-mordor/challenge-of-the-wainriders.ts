// The save fixtures of Challenge of the Wainriders (vengeance-of-mordor cycle part 6), written into src/campaign/fixtures/challenge-of-the-wainriders.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `wainriders-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists are played with the scenario's golden policy (test/scenarios/challenge-of-the-wainriders/game.ts: all but one character quest, the players travel and engage, a racing test exhausts the character with the most of the stat it tests, every other Choose takes the first option).
import { wainridersIntent } from "../../../test/scenarios/challenge-of-the-wainriders/game.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-wainriders");

export const wainridersFixtures = async () => standaloneWonLost(say, "wainriders", { campaignId: "vengeance-of-mordor", scenarioId: "challenge-of-the-wainriders", seatCount: 2, answer: (state, ctx, memory) => wainridersIntent(state, ctx, memory) }, "WAINRIDERS_SEEDS");
