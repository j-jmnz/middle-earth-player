// The save fixtures of The Horse Lord's Ire (oaths-of-the-rohirrim cycle part 3), written into src/campaign/fixtures/the-horse-lords-ire.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `ire-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists' policy answers the scenario's questions: every choice takes its first option, and the policy plays and uses every card it can.
import { nextIntent } from "../../../test/harness/auto-player.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-ire");

// The scenario needs no answers of its own in place of that policy while it loses a game of it (a Mount put on an enemy on stage 3B, or threat 50), whatever it answers.
export const ireFixtures = async () => standaloneWonLost(say, "ire", { campaignId: "oaths-of-the-rohirrim", scenarioId: "the-horse-lords-ire", seatCount: 2, answer: (state, ctx, memory) => nextIntent(state, ctx, { scout: "", prefer: "", protect: "", play: true, act: true }, memory) }, "IRE_SEEDS");
