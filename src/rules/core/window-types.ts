// The windows a game stops in, the one open `ScenarioState.window` names (state-types.ts re-exports the type).

export type Window =
  | { kind: "mulligan" }
  | { kind: "pass" }
  | { kind: "travel" }
  | { kind: "optionalEngage" }
  | { kind: "chooseEnemy"; reason: "engagement" | "attack"; seat: number; options: readonly string[] }
  | { kind: "defense"; enemyId: string; seat: number }
  // `seat`: separate stages total archery per stage, and only that stage's seat assigns it (mec109.multiple-staging-areas).
  | { kind: "archery"; total: number; seat?: number }
  // `targets`: a card opened the window (OfferAttacks): the seat may attack only these enemies, each once, as extra attacks.
  | { kind: "playerAttack"; targets?: readonly string[] }
  | { kind: "hideCommit"; seat: number }
  | { kind: "fortitudeCommit"; seat: number }
  | { kind: "escapeCommit"; seat: number }
  | { kind: "frameAction" }
  | { kind: "choose"; seat: number; options: readonly string[] }
  | { kind: "cancelOffer"; seat: number }
  | { kind: "response"; seat: number }
  // A card shown to a player (the top of the encounter deck). The player closes it with a pass.
  | { kind: "look"; seat: number; cardIds: readonly string[]; side?: "A" }
  // The scenario is won: a player answers the choice that Resolution instruction `step` opens.
  | { kind: "resolution"; step: number; seat: number };
