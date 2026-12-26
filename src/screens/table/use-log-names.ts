// The names the table's log reads its lines with (play/store/log.ts, LogNames): cards by instance and by code, the card a cause names,
// rule titles and ledger lines. Kept apart from the table view, which hands it the session, the game and the names it already holds.
import { useMemo } from "react";

import { useWords } from "../../ui/words";
import { ledgerLine, ruleTitle } from "../../play/cards/ledger";
import type { SheetNames } from "../../play/choice/sheet-types";
import { causeKey, type LogNames } from "../../play/store/log";
import { effectById, playIntoRule, type ScenarioState } from "../../play/store/store";
import type { OpenedTable } from "./view";

export function useLogNames(session: OpenedTable, game: ScenarioState, names: SheetNames, nameOf: (code: string) => string): LogNames {
  const ctx = session.ctx;
  const w = useWords();
  return useMemo(
    () => ({
      ...(game.ally != null ? { ally: game.ally } : {}),
      card: names.card,
      code: nameOf,
      // A cause on the Lost Island side of a double-sided location names a Lost Island, never the location.
      effectCard: (effectId: string, lineId: string) => {
        const code = effectById(ctx, effectId)?.cardCode;
        return code ? causeKey(code, lineId, session.world.cards.get(code)?.keywords.uncharted === true) : null;
      },
      rulePrefix: w.logRule,
      rule: ruleTitle,
      line: ledgerLine,
      effectLine: (effectId: string) => {
        const line = effectById(ctx, effectId)?.lines[0];
        return line ? ledgerLine(line) : null;
      },
      into: (cardId: string) => playIntoRule(ctx, game.cards[cardId]?.code ?? "")?.into,
      typeOf: (cardId: string) => session.world.cards.get(game.cards[cardId]?.code ?? "")?.type ?? null,
    }),
    [names, nameOf, ctx, session, game, w],
  );
}
