// The save fixtures of The Fortress of Nurn (vengeance-of-mordor cycle part 9), written into src/campaign/fixtures/the-fortress-of-nurn.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `nurn-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists are played with the scenario's golden policy (test/scenarios/the-fortress-of-nurn/game.ts: all but one character quest, Thane Ulchor is engaged first and attacked first).
import { nurnIntent } from "../../../test/scenarios/the-fortress-of-nurn/game.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-nurn");

export const nurnFixtures = async () => standaloneWonLost(say, "nurn", { campaignId: "vengeance-of-mordor", scenarioId: "the-fortress-of-nurn", seatCount: 2, answer: (state, ctx, memory) => nurnIntent(state, ctx, memory) }, "NURN_SEEDS");
