import { useLocalSearchParams } from "expo-router";

import { HeroChoice } from "../../briefing/hero-choice";
import { routeCode } from "../../nav/route-code";

// The hero list a campaign briefing opens for a seat (briefing/hero-choice.tsx): `out` is the fallen hero to replace, absent for a trade;
// `scenarioId` is the briefing Back returns to; `party` and `others` are the heroes this seat and the other seat play now, comma-separated;
// `free` is "1" when the campaign card waives the hero-change penalty.
export default function HeroSwap() {
  const params = useLocalSearchParams<{ saveId: string; scenarioId?: string; seat?: string; out?: string; party?: string; others?: string; free?: string }>();
  const saveId = routeCode(params.saveId);
  const list = (value: string | undefined): string[] => (typeof value === "string" && value !== "" ? value.split(",") : []);
  if (!saveId) return null;
  const out = typeof params.out === "string" && params.out !== "" ? params.out : null;
  return <HeroChoice saveId={saveId} scenarioId={routeCode(params.scenarioId)} seat={Number(params.seat ?? "0") || 0} out={out} party={list(params.party)} others={list(params.others)} free={params.free === "1"} />;
}
