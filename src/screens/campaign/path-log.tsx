// The campaign log's short form beside the road in a large window (docs/design-system.md, Campaign path): the heroes, the fallen,
// the threat, the boons, the burdens and the total, worded as the log words them. A list with nothing in it is left out. A card's name opens its preview.
import { useShownName } from "../../play/cards/spanish/card-names";
import { inArray } from "drizzle-orm";
import { useMemo } from "react";
import { View } from "react-native";

import { printedMap } from "../../campaign/cards";
import type { Save } from "../../campaign/save";
import { threatWords } from "../../campaign/two-towers-view";
import { cards } from "../../catalog/schema";
import { useWords } from "../../ui/words";
import { useDatabases } from "../data/databases";
import { Eyebrow } from "../kit/chrome";
import { Text } from "../../ui/text";
import { CardLines } from "./card-lines";
import { carryTable } from "./carry-words";
import { poolKindLines, seatLines, type Line } from "./log-facts";

export function PathLog({ save, onCard }: { save: Save; onCard: (code: string) => void }) {
  const w = useWords();
  const shown = useShownName();
  const { catalog } = useDatabases();
  const { log, seatCount } = save;
  const rows = useMemo(() => {
    const codes = [...log.heroesBySeat.flat(), ...log.fallenHeroesBySeat.flat(), ...log.campaignPool.flatMap((card) => (card.attachedTo ? [card.code, card.attachedTo] : [card.code]))];
    return codes.length === 0 ? [] : catalog.select().from(cards).where(inArray(cards.code, [...new Set(codes)])).all();
  }, [catalog, log]);
  const printed = useMemo(() => printedMap(rows), [rows]);
  const nameOf = (code: string) => shown(code, rows.find((row) => row.code === code)?.name ?? code);
  const pool = (kind: "boon" | "burden") => poolKindLines(log.campaignPool, (code) => printed.get(code)?.campaignKind === kind, log.usedOnce, seatCount, nameOf, w);
  const named: readonly (readonly [string, string, readonly Line[]])[] = [
    ["heroes", w.logHeroes, seatLines(log.heroesBySeat, seatCount, nameOf, w)],
    ["fallen", w.logFallen, seatLines(log.fallenHeroesBySeat, seatCount, nameOf, w)],
    ["boons", w.logBoons, pool("boon")],
    ["burdens", w.logBurdens, pool("burden")],
  ];
  const threat = threatWords(log, seatCount, carryTable(w).threat);
  const figures = [
    ...(threat === carryTable(w).threat.none ? [] : [["threat", w.logThreat, threat] as const]),
    ["score", w.logTotal, String(log.score)],
  ] as const;
  return (
    <View testID="path-log" className="gap-2">
      {named.filter(([, , lines]) => lines.length > 0).map(([id, label, lines]) => (
        <View key={id}>
          <Eyebrow header>{label}</Eyebrow>
          <CardLines lines={lines} onCard={onCard} testID={`path-log-${id}`} className="mt-0.5 text-label text-bone" />
        </View>
      ))}
      {figures.map(([id, label, value]) => (
        <View key={id}>
          <Eyebrow header>{label}</Eyebrow>
          <Text testID={`path-log-${id}`} className="mt-0.5 text-label text-bone">
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}
