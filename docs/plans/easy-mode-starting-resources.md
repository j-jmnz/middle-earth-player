# Plan: a choice of starting resources on Easy

A player asked for Easy with 1, 2 or 3 starting resources on each hero, to play theme decks that have little synergy. The Discord poll of 2026-12-08 was divided: 9 votes to keep Easy as printed, 7 for a choice of 1 to 3, none for a limit of 2, 4 with no strong opinion. This plan gives the choice to the players who want it and changes nothing for a player who does not turn it on. Not built: the user decides first (Open for the user).

## Decisions

All are agent recommendations until the user confirms them.

- **A house rule, off by default.** Easy as printed stays the Easy every player gets (`docs/brief.md`, Core round). The choice is behind a Gameplay setting, as Casual deck size is (`docs/brief.md`, Deckbuilding). A player who never opens the setting sees no new control and no new word.
- **Not a fourth difficulty.** The difficulty stays Easy, with the Easy encounter counts. Only the number of resources of Setup step 2 changes. Screens name it "Easy, 2 resources each" and mark it "House rule", never as printed.
- **Easy only.** Normal and Nightmare take no extra resource. A player who wants the full encounter deck with more resources is outside the request and the poll.
- **1, 2 or 3 and no more.** The values are the ones the poll asked about. One is Easy as printed.
- **Chosen for each game.** The briefing holds the choice beside the difficulty, so one scenario of a campaign can take 3 and the next 1. The setting only shows the control.
- **Every record says it.** A run stores the number. Each place that shows a game's difficulty shows the number with it, so a win a player shares is never read as a printed Easy win.
- **Feats stay earned.** A feat is earned on any difficulty unless its condition names one (`docs/brief.md`, Feats), feats give nothing, and a theme deck is what the Kindred family is for. The other choice is in Open for the user.

## 1. The rule in the engine

- `SetupInput` and `StartInput` gain `easyResources?: 1 | 2 | 3`, read only when `difficulty` is Easy. Absent is 1, so every stored game, golden and fixture replays unchanged.
- `src/rules/setup/setup.ts` adds that number where it adds 1 now. Where the Easy mode card prints the resource itself (`modeAddsEasyResource`, The Hunt for the Dreadnaught), the card adds its 1 and step 2 adds the rest.
- Tests with the scene kit: 1, 2 and 3 on a plain scenario, a campaign seat that already starts with resources (`SetupSeat.resources`), and the Dreadnaught Easy mode card. No new golden.
- Whether `ENGINE_VERSION` moves follows `.claude/agents/implementer.md`: no stored game changes, so the recommendation is no bump.

## 2. The loadout and the save

- The campaign loadout and `StandaloneLoadout` (`src/campaign/save.ts`, `src/campaign/standalone.ts`) gain the optional number. A save with none reads as 1, so no migration and no `Breaking:` line.
- The loadout stores what the game was dealt with, as `BriefingSeat.minimum` does, so a game in progress opens again after the setting is turned off.
- The run record's setup gains the number (`docs/architecture.md`, Run facts). A backup and a restore carry it with the save.

## 3. The setting and the briefing

- Settings, Gameplay gains "Starting resources on Easy" (off by default), with a line that says it is a house rule and that printed Easy gives 1. `designer` adds the row (`docs/design-system.md`, Settings).
- With the setting on and Easy chosen, the briefing and the standalone briefing show a switch of 1, 2 and 3 under the difficulty switch, at 1 first. The difficulty note (`difficultyNoteEasy`) names the chosen number and, above 1, "House rule".
- With the setting off the briefing is as it is now. A game dealt with 2 or 3 keeps its number.
- Every new string is a key in each language's catalogue (`docs/architecture.md`, Menu words) and passes `avoid-ai-writing` in detect mode. `ux` reviews the shots.

## 4. What other players see

- The outcome screen, the Resolution, the saves list and a run's row show "Easy, 3 resources each" where they show Easy.
- A feat's share card and the Discord bot's replies add the house rule mark when the game that earned the feat used 2 or 3 (`docs/design-system-feats.md`, The share card; `docs/discord-issues.md`).
- Online play (`docs/plans/online-multiplayer.md`): the host's number is a part of the room's difficulty. The waiting room shows it before Ready and a public table's row shows it, so no player joins such a table without knowing. The difficulty filter treats it as Easy.

## 5. Docs

`docs/brief.md` (Core round, Screens), `docs/architecture.md` (Run facts) and `docs/design-system.md` (Settings, Briefing) state the rule in the same change. `PRIVACY.md` changes only if the number is sent somewhere new (the online room).

## Not in this plan

- Extra resources on Normal or Nightmare, more than 3, or a different number for each hero or seat.
- Other house rules (extra cards in the opening hand, a lower starting threat). Each is its own decision.
- A change to the Easy encounter counts.

## Open for the user

- **Build it or not.** The poll does not give a clear majority. The recommendation is to build it as an opt-in house rule, because the 9 votes for printed Easy lose nothing: their Easy does not change and they see no new control.
- **Feats.** The recommendation keeps feats earned and marks the share. The stricter choice: a game with 2 or 3 earns no feat and no achievement. It keeps every record the same for all players, but the players who asked for this feature then earn nothing with their theme decks.
- **The limit.** 3, as asked, or 2. No vote went to 2.
