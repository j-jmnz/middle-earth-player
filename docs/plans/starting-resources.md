# Plan: a choice of starting resources

A player asked for Easy with 1, 2 or 3 starting resources on each hero, to play theme decks that have little synergy. The Discord poll of 2026-12-08 was divided: 9 votes to keep Easy as printed, 7 for a choice of 1 to 3, none for a limit of 2, 4 with no strong opinion. This plan gives the choice to the players who want it, on Easy and on Normal, and changes nothing for a player who does not turn it on. Not built.

## Decisions

- **Easy and Normal** (user instruction, 2026-12-21). Both difficulties take the choice. Nightmare takes none.
- **A notice when the setting is turned on** (user instruction, 2026-12-21). It says that this is a house rule and that it could break the game experience the designers intended. The player confirms it or leaves the setting off.
- **A house rule, off by default** (agent recommendation). Easy and Normal as printed stay what every player gets (`docs/brief.md`, Core round). The choice is behind a Gameplay setting, as Casual deck size is (`docs/brief.md`, Deckbuilding). A player who never opens the setting sees no new control and no new word.
- **Not a new difficulty** (agent recommendation). The difficulty and its encounter counts stay. Only the number of resources of Setup step 2 changes. Screens name it "Easy, 2 resources each" or "Normal, 1 resource each" and mark it "House rule", never as printed.
- **Up to 3** (agent recommendation). The number is what each hero starts with: 1, 2 or 3 on Easy, where 1 is as printed, and 0, 1, 2 or 3 on Normal, where 0 is as printed.
- **Chosen for each game** (agent recommendation). The briefing holds the choice beside the difficulty, so one scenario of a campaign can take 3 and the next the printed number. The setting only shows the control.
- **Every record says it** (agent recommendation). A run stores the number. Each place that shows a game's difficulty shows the number with it, so a win a player shares is never read as a printed win.
- **Feats stay earned** (agent recommendation). A feat is earned on any difficulty unless its condition names one (`docs/brief.md`, Feats), feats give nothing, and a theme deck is what the Kindred family is for. The other choice is in Open for the user.

## 1. The rule in the engine

- `SetupInput` and `StartInput` gain `startingResources?: 0 | 1 | 2 | 3`: the resources Setup step 2 puts on each hero. Absent is the printed number of the difficulty (1 on Easy, 0 on Normal and Nightmare), so every stored game, golden and fixture replays unchanged.
- `src/rules/setup/setup.ts` adds that number where it adds Easy's 1 now. Where the Easy mode card prints the resource itself (`modeAddsEasyResource`, The Hunt for the Dreadnaught), the card adds its 1 and step 2 adds the rest.
- The start refuses a number the difficulty does not allow (0 on Easy, any number on Nightmare).
- Tests with the scene kit: each number on Easy and on Normal, a campaign seat that already starts with resources (`SetupSeat.resources`), and the Dreadnaught Easy mode card. No new golden.
- Whether `ENGINE_VERSION` moves follows `.claude/agents/implementer.md`: no stored game changes, so the recommendation is no bump.

## 2. The loadout and the save

- The campaign loadout and `StandaloneLoadout` (`src/campaign/save.ts`, `src/campaign/standalone.ts`) gain the optional `startingResources`. A save with none reads as the printed number, so no migration and no `Breaking:` line.
- The loadout stores what the game was dealt with, as `BriefingSeat.minimum` does, so a game in progress opens again after the setting is turned off.
- The run record's setup gains the number (`docs/architecture.md`, Run facts). A backup and a restore carry it with the save.

## 3. The setting and the briefing

- Settings, Gameplay gains "Starting resources" (off by default), with a line that says it is a house rule and what Easy and Normal print. `designer` adds the row and the notice (`docs/design-system.md`, Settings).
- Turning the setting on opens the notice before the setting changes: this is a house rule, and it could break the game experience the designers intended. One button turns it on and one keeps it off. Turning it off asks nothing.
- With the setting on and Easy or Normal chosen, the briefing and the standalone briefing show a switch of the numbers under the difficulty switch, at the printed number first. A change of difficulty puts it back to that difficulty's printed number. The difficulty note (`difficultyNoteEasy`, `difficultyNoteNormal`) names the chosen number and, when it is not the printed one, "House rule". Nightmare shows no switch.
- With the setting off the briefing is as it is now. A game dealt with another number keeps it.
- Every new string is a key in each language's catalogue (`docs/architecture.md`, Menu words) and passes `avoid-ai-writing` in detect mode. `ux` reviews the shots.

## 4. What other players see

- The outcome screen, the Resolution, the saves list and a run's row show "Easy, 3 resources each" or "Normal, 2 resources each" where they show the difficulty.
- A feat's share card and the Discord bot's replies add the house rule mark when the game that earned the feat did not use the printed number (`docs/design-system-feats.md`, The share card; `docs/discord-issues.md`).
- Online play (`docs/plans/online-multiplayer.md`): the host's number is a part of the room's difficulty. The waiting room shows it before Ready and a public table's row shows it, so no player joins such a table without knowing. The difficulty filter treats it as its difficulty.

## 5. Docs

`docs/brief.md` (Core round, Screens), `docs/architecture.md` (Run facts) and `docs/design-system.md` (Settings, Briefing) state the rule in the same change. `PRIVACY.md` changes only if the number is sent somewhere new (the online room).

## Not in this plan

- Extra resources on Nightmare, more than 3, or a different number for each hero or seat.
- Other house rules (extra cards in the opening hand, a lower starting threat). Each is its own decision.
- A change to the encounter counts of a difficulty.

## Open for the user

- **Feats.** The recommendation keeps feats earned and marks the share. The stricter choice: a game with a number that is not the printed one earns no feat and no achievement. It keeps every record the same for all players, but the players who asked for this feature then earn nothing with their theme decks.
- **The limit.** 3, as asked, or 2. No vote went to 2.
