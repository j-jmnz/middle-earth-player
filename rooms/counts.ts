// What the room counts (docs/architecture.md, Room server, Counts): rooms opened, differences, void numbers, refused intents and repairs, in Workers Analytics Engine as a number with the name of the count and no
// id of a room, a player or a game. `PRIVACY.md` says so. The binding is absent in tests and local runs, and the room then counts nothing.
import type { AnalyticsDataset } from "./env.ts";
import type { Metric } from "./types.ts";

export function count(dataset: AnalyticsDataset | undefined, metric: Metric): void {
  dataset?.writeDataPoint({ indexes: [metric], blobs: [metric], doubles: [1] });
}
