// The save fixtures of The Aldburg Plot (oaths-of-the-rohirrim cycle part 4), written into src/campaign/fixtures/the-aldburg-plot.json by scripts/e2e/fixtures.ts: real standalone games of saved decklists (the fixture decks of scripts/e2e/seed-kit.ts), two-handed, Easy, so each is one open game. `plot-lost` is the first seed that loses,
// parked on the loss. A cycle has no log and no earlier part. There is no won fixture: the registry names none, so `standaloneWonLost` plays for none (docs/architecture.md, Tests).
// The saved decklists' policy answers the scenario's questions: every choice takes its first option, and the policy plays and uses every card it can.
import { nextIntent } from "../../../test/harness/auto-player.ts";
import { createLog } from "../../log.ts";
import { standaloneWonLost } from "../seed-kit.ts";

const say = createLog("e2e-plot");

// The scenario needs no answers of its own in place of that policy while it loses a game of it (the simple player is eliminated by its threat before it gathers a second Clue), whatever it answers.
export const plotFixtures = async () => standaloneWonLost(say, "plot", { campaignId: "oaths-of-the-rohirrim", scenarioId: "the-aldburg-plot", seatCount: 2, answer: (state, ctx, memory) => nextIntent(state, ctx, { scout: "", prefer: "", protect: "", play: true, act: true }, memory) }, "PLOT_SEEDS");
