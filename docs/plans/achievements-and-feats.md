# Plan: achievements and feats

The app records what a player has done and shows it: the achievement lists that the campaign booklets print, and feats that the app adds for the short, the middle and the long term. They are earned on the device with no account; an account only keeps a copy (`docs/architecture.md`, Accounts). Nothing here changes a rule of play, a save or a golden.

Sections 1 to 7 are run by `orchestrator` in order. Section 8 is one run for each campaign or cycle, after the first seven.

## Decisions

- **An account may hold achievements and feats** (user instruction, 2026-12-08; `docs/brief.md`, Persistence and shipping). Sign-in stays on Settings, Saves.
- The rest are the agent's recommendations of 2026-12-09, from the research under Sources:
  - **Two words, two things.** An *achievement* is an entry of a list a booklet prints, with its printed name and text. A *feat* is the app's own. A screen never shows a feat as printed.
  - **One screen, Feats**, with the feats first and the printed lists under them.
  - **No points, no ranks between players, no share of players who earned it.** The app has one player and no server in the play loop; a rarity figure would need one.
  - **Nothing is hidden.** Every feat shows its name and its full condition before it is earned. A printed achievement that names a late card shows only after its scenario is reached, as the booklet's own page would be read.
  - **No feat for a loss, for luck or for a bare count.** A count is of wins the player would play anyway, shows its progress and has marks on the way.
  - **Nothing can be missed.** A feat can always be earned by another game; no save or campaign choice closes one.
  - **Easy counts.** A feat is earned on any difficulty unless its condition names one, and a Nightmare win counts wherever a Normal win does.
  - **An earned feat is kept.** A restore, a sync or a new set never takes one away. Only Undo of the move that earned it does.
  - **Feats are told at the end of a game**, on the Resolution and the standalone outcome, never during play. A setting turns the telling off; feats are still recorded.
  - **A released set is closed.** New scenarios bring a new set; a set a player completed stays complete.

## Sources

Read online on 2026-12-09. A page that could not be opened is not listed.

| Source | What the plan takes from it |
| --- | --- |
| Hamari and Eranti, Framework for Designing and Evaluating Game Achievements, https://dl.digra.org/index.php/dl/article/view/545 | A feat is a signifier (name, picture, description), a completion logic (trigger, pre-requirement, conditions, multiplier) and a reward. The catalogue holds those fields, and the description states every condition. |
| Montola and others, Applying Game Achievement Systems to Enhance User Experience, https://users.aalto.fi/~luceroa1/publications/2009/montola09_achieve.pdf | Players dislike quantity over quality; a clear notice is needed; achievements teach features; an easy way out. |
| Blair, The Cake Is Not a Lie, parts 1 to 3, https://www.gamedeveloper.com/design/the-cake-is-not-a-lie-how-to-design-effective-achievements | Measure how well, not only whether. Visible feats first. In a game that needs attention, tell at a break. No negative achievements. Steps and a meta feat hold interest. |
| McClanahan, Achievement Design 101, https://www.gamedeveloper.com/design/achievement-design-101 | "Why is this hard? Is that reason fun?": skill, not luck or grind. Nothing missable. A harder mode also gives the easier feat. |
| Jakobsson, The Achievement Machine, https://dl.digra.org/index.php/dl/article/view/454 | Achievements change how everyone plays, so none rewards play that harms the game. |
| Google Play Games quality checklist, https://developer.android.com/games/pgs/quality | Some feats in the first hour and not more than one in the first minutes, most in the middle, one or two very hard; progress shown; chance avoided; offline unlock. |
| Steam achievements, https://partner.steamgames.com/doc/features/achievements | Earned offline and merged across machines by keeping the most progress; a locked picture is the earned one in grey; new content in a new set. |
| Apple Human Interface Guidelines, Game Center, https://developer.apple.com/design/human-interface-guidelines/game-center | Locked, in progress and completed states; the list in the order of the common path; one picture each, centred for a circle. |
| HyperDot and ID@Xbox, https://news.xbox.com/en-us/2020/01/31/how-community-influenced-hyperdot-achievement-design/ | Mix progress feats with play-style feats; do not ask for far more play than the game holds. |
| WCAG 1.4.1, https://www.w3.org/WAI/WCAG21/Understanding/use-of-color.html | A tier and the locked state are never told by colour alone. |
| Ered Mithrin and Dream-chaser campaign booklets (`data/rules/emce.md`, `data/rules/dcce.md`) | The two printed Achievement Lists, each with a Campaign-only part. Their pattern: one twist for each scenario, feats across scenarios, campaign-long limits, a small-pool win, an Expert win, names that are jokes. The other booklets in `data/rules/` print no list. |
| Vision of the Palantír, Quest of the Week, https://visionofthepalantir.com/2024/07/27/qotw-lost-in-mirkwood-results/ | The community writes a twist for each quest in the booklets' pattern; section 8 does the same. |

## The first set of feats

Four tiers by how long a feat takes, and one family for Nightmare. The numbers in a condition are first values; section 3 tries each against the golden games and the runs of a real save, and a feat that almost every win or almost no win earns is changed there. The picture of each is `assets/images/feats/<id>.png`.

### Stone, for the first games

| Id | Name | Condition |
| --- | --- | --- |
| `the-road-goes-ever-on` | The Road Goes Ever On | Finish a game, won or lost. |
| `a-light-in-dark-places` | A Light in Dark Places | Win a scenario. |
| `gathering-of-the-company` | Gathering of the Company | Win with a deck you built, imported or changed. |
| `lone-wanderer` | Lone Wanderer | Win a game with one deck. |
| `stand-together` | Stand Together | Win a game with two decks. |
| `the-tale-begins` | The Tale Begins | Win the first scenario of a campaign. |
| `onward` | Onward | Quest successfully by 10 or more. |
| `together-we-strike` | Together We Strike | Destroy an enemy with one attack by three or more characters. |
| `swift-arrows` | Swift Arrows | Destroy two enemies in one combat phase. |
| `shield-wall` | Shield-wall | Defend three attacks in one round with no damage to a defender. |
| `not-all-who-wander` | Not All Who Wander | Explore four locations in one game. |
| `the-blade-reforged` | The Blade Reforged | Win a scenario that you lost before. |

### Silver, for weeks of play

| Id | Name | Condition |
| --- | --- | --- |
| `banner-of-leadership` | Banner of Leadership | Win with only Leadership heroes. |
| `edge-of-tactics` | Edge of Tactics | Win with only Tactics heroes. |
| `flame-of-spirit` | Flame of Spirit | Win with only Spirit heroes. |
| `leaf-of-lore` | Leaf of Lore | Win with only Lore heroes. |
| `the-three-hunters` | The Three Hunters | Win with Aragorn, Legolas and Gimli among your heroes. |
| `kin-and-company` | Kin and Company | Win with three or more heroes who all share a trait. |
| `unseen-by-the-eye` | Unseen by the Eye | Win with each player's threat at 30 or lower. |
| `edge-of-a-knife` | On the Edge of a Knife | Win with a player's threat at 45 or higher. |
| `none-shall-fall` | None Shall Fall | Win with no character of yours destroyed. |
| `last-one-standing` | Last One Standing | Win with one hero left in play. |
| `swift-as-the-wind` | Swift as the Wind | Win in five rounds or fewer. |
| `mighty-blow` | Mighty Blow | Destroy an enemy with one attack of 12 or more. |
| `a-better-road` | A Better Road | Win a scenario again with a better score than your best. |
| `back-again` | Back Again | Win a scenario again with no hero of your earlier win. |
| `many-paths` | Many Paths | Win with five different decks. |
| `journeys-end` | Journey's End | Complete a campaign. |
| `a-cycle-complete` | A Cycle Complete | Win every scenario of one cycle. |

### Gold, for months of play

| Id | Name | Condition |
| --- | --- | --- |
| `a-hundred-victories` | A Hundred Victories | Win 100 games. Marks at 10, 25 and 50. |
| `the-free-peoples` | The Free Peoples | Win with 40 different heroes. |
| `no-one-left-behind` | No One Left Behind | Complete a campaign with no fallen hero. |
| `faithful-company` | Faithful Company | Complete a campaign with the heroes you began it with. |
| `the-saga-entire` | The Saga Entire | Complete the three campaigns of The Lord of the Rings saga. |
| `keeper-of-the-lists` | Keeper of the Lists | Complete every achievement of one printed list. |
| `keeper-of-the-red-book` | Keeper of the Red Book | Complete every campaign of the set. |
| `captain-of-the-west` | Captain of the West | Win every scenario of the set. |

### Nightmare, in black iron

A family of its own for the scenarios that have a Nightmare deck (`src/campaign/playable.ts`). It runs from a first Nightmare win to all of them, so it has feats for the middle and the long term. A player who never plays Nightmare sees it as one closed section.

| Id | Name | Condition |
| --- | --- | --- |
| `into-the-dark` | Into the Dark | Win a Nightmare game. |
| `alone-in-the-night` | Alone in the Night | Win a Nightmare game with one deck. |
| `not-one-lost` | Not One Lost | Win a Nightmare game with no hero destroyed. |
| `before-the-dawn` | Before the Dawn | Win a Nightmare game in six rounds or fewer. |
| `under-the-eye` | Under the Eye | Win a Nightmare game with each player's threat at 35 or lower. |
| `one-banner-in-the-night` | One Banner in the Night | Win a Nightmare game with heroes of one sphere only. |
| `the-same-company` | The Same Company | Win a scenario in Normal and in Nightmare with the same heroes. |
| `a-cycle-of-nights` | A Cycle of Nights | Win every Nightmare scenario of one cycle or campaign. |
| `through-shadow` | Through Shadow | Win 10 different Nightmare scenarios. |
| `unbroken-by-shadow` | Unbroken by Shadow | Win every Nightmare scenario of the set. |

### Mithril, the last one

| Id | Name | Condition |
| --- | --- | --- |
| `true-silver` | True-silver | Earn every other feat of the first set, the Nightmare family included. |

"Of the set" is the list of scenarios and campaigns playable when the set is released, written into the catalogue then, so later content does not move a finished feat.

## 1. The facts of a finished game

Not built. A run (`RunRecord`, `src/campaign/runs.ts`) says who won, the heroes, the rounds, the threats and the score. The feats also need what happened during the game and how it was set up.

- **Setup facts on the run**: the difficulty, the mode cards, and for each seat the deck's id, whether it is a pre-built deck unchanged, and the products its player cards come from (for a small-pool win). `runOf` takes them from the dealt loadout. A run written before this has none, and a feat that needs one is not given for it.
- **Play facts**: a pure fold over the engine's steps (`EngineStep`, `src/rules/core/intents.ts`) that keeps only what a condition reads: the largest quest margin, enemies destroyed by phase and by attack with the attackers and the attack total, defences with no damage by round, locations explored, characters destroyed, heroes left. A printed achievement adds its own counter beside these (section 6).
- **Where the fold runs**: over a replay of the finished game (`replay` with its observer, `src/campaign/replay.ts`), after the first paint of the Resolution, in slices of a few milliseconds, cached by the save. It reads the steps and changes nothing, so an Undo needs no care, the engine version does not move and every golden stays as it is. The facts are stored on the run as one JSON column.
- **Exit**: the fold has a test for each fact on a scene-kit layout; the golden suite checks that the fold over each golden's trail gives the same facts twice; the replay's time on the longest golden is measured and is in the commit body.

## 2. The catalogue and the judge

Not built.

- **The catalogue** is one typed list in code: id, set, tier, name, description, the condition as data, the multiplier and its marks, and the picture. A test fails when an id has no picture, two feats share a name, a name is also a printed achievement's name, or a description is longer than two lines at the largest text size.
- **A condition** is a small closed set of forms, not free code: a test of one run and its facts; a count of distinct runs that pass a test (by scenario, by hero, by deck); a best-of comparison with earlier runs of the same scenario; a test of a campaign log; all of a list earned. `pnpm effects render` is the model: a script prints each condition as English, and a test compares that English with the description, so the words and the logic cannot drift.
- **The judge** is a pure function from the catalogue, the runs and the campaign logs to the earned feats and each feat's progress. Progress is always derived and never stored.
- **Exit**: one test for each feat, earned and not earned, on built runs; no test plays a game (`.claude/rules/code-standards.md`, Test cost).

## 3. Storage and the first award

Not built.

- **A `feats` table in `user.db`**: the feat's id, when it was earned and the run that earned it. It is in every backup because the backup is the database.
- **The write**: when a run is written, the judge runs on the runs and adds the new rows in the same deferred work as the run record, flushed as that work is (`.claude/rules/code-standards.md`, Saving). Deleting a run on Undo deletes the rows that name it.
- **A restore merges and never removes**: `restoreBackup` keeps the union of the device's rows and the file's rows, with the earlier date for a feat in both.
- **The first award**: the first launch with this build runs the judge over the runs and logs already on the device. Those feats are told once, as one line with their count, not one notice each.
- **Tuning**: a script in the scratchpad runs the judge over the golden games and a real save and prints the share of wins that earn each feat. The numbers of The first set of feats are set from it, and the result is in the commit body.
- **Exit**: migration, restore and Undo tests; `PRIVACY.md` says that feats are stored on the device and are part of a backup.

## 4. The screens

Not built. `designer` writes the design first (section 5), then `implementer` builds, and `ux` reviews.

- **Feats** is a pushed route beside History, opened by a pill next to the History pill on Campaigns and Scenarios. Tiers are sections in the order stone, silver, gold, Nightmare, mithril; in a tier, earned feats are in the order earned, then the others in the order of the common path. A row is the picture, the name, the condition, and either the date earned or a progress line with its marks. The printed lists follow, one parchment sheet for each booklet (section 6).
- **At the end of a game** the Resolution and the standalone outcome show a Feats earned group under the score: the picture, the name and the condition of each, and for a counted feat the progress this game added. It appears when the facts are ready and moves no control that is already on the screen.
- **Outside a game** (a deck feat, the first award) the toast (`src/screens/kit/toast.ts`) carries one line; the screen reader hears it through the polite live region.
- **The setting** Feats (On, Off) under Playing hides the group and the toast. The Feats screen stays.
- **Exit**: `pnpm browser shot` of Feats in both themes, at the largest text size and on a narrow phone; the Resolution with one and with five feats; screen-reader labels say the name, the tier in words, and earned or not earned.

## 5. The pictures

Built: a picture for each feat of the first set and three seals for the printed lists, in `assets/images/feats/`, PNG with a clear background, made with Higgsfield on 2026-12-09 (GPT Image 2.6 at its highest quality and size), then trimmed and reduced. A feat's file is its id; `seal-ered-mithrin`, `seal-dream-chaser` and `seal-campaign` are the printed lists' seals.

- **The recipe** (user instruction, 2026-12-09: rough, with no glimmer, as if dug out of a lost civilization). Each is one object, front view, centred, with no words, people or faces, so it stays within `docs/design-system.md` (Direction): objects, not scenes. Each looks like a find in a museum: pitted, chipped, with earth in the hollows, matte, with no glow and no shine. Stone is a weathered slate disc with a worn pale inlay and a notched ring. Silver is a corroded hand-struck medallion, black with tarnish and pale where it is rubbed. Gold is the same in dull, dirty gold with a worn beaded rim. Nightmare is a rusted black iron disc with a broken spiked rim and dull red enamel in its grooves; red is the enemy's (`docs/design-system.md`, Direction). Mithril is a pale scuffed disc in an eight-pointed star. A printed list is a dried, cracked wax seal on a scrap of parchment, since parchment is what gets recorded.
- **A new picture** is made from an earlier one of its tier as the reference image, with the prompt "Same excavated artefact as the reference image … Replace the emblem with: <one object>", so a later set matches.
- **Tier and state without colour**: the rim's shape tells the tier, and its word is in the row. A feat not earned is its picture in grey at part strength with the words Not earned; a counted feat shows its progress line.
- **Not built**: a Feats section in `docs/design-system.md` (sizes, the locked treatment, the Resolution group, the Light theme's ground under a dark medallion); a contrast check of each locked picture against both grounds; the pictures' credit line on the About page; smaller files for the list rows if the web export's size test asks for them.

## 6. The printed achievement lists

Not built. The text is the booklet's (`.claude/rules/authority.md`, Authority).

- **Data**: a rule span for each list in `data/rules/index.json`, and the build writes one entry for each achievement (list, part, printed name, printed text). The names and texts are quoted, never reworded.
- **Reading**: each achievement is read like a card line. Its condition is a record over the run's facts, the campaign log, or a counter added to the fold for it, with a test from the printed line. A reading the text does not settle is an open point, researched and written in the scenario's or the box's file.
- **Player counts**: the app has one or two decks, so a line with a number for each count of players uses the first two.
- **A line the app cannot decide** (it needs a card or a mode the app does not have, or a judgement no state holds) keeps a checkbox the player ticks by hand, as on paper, and the row says so. A test lists these lines; the list only shrinks.
- **Screen**: one parchment sheet for each booklet with the list's seal, the printed order, a check for each line, and Campaign-only as its own part. A campaign-only line reads the campaign's log, so a second campaign can earn what the first did not.
- **Exit**: both lists built; every line is automatic with a test or is in the by-hand list with its reason; `pnpm data check` is green.

## 7. The account's copy

Not built, and built only after the online save is live (`docs/phases/STATUS.md`, Standing decisions).

- **Server**: a `feats` table beside `saves` in `accounts/`, with one request to send the device's rows and get the account's. The server keeps the union and the earlier date; it never deletes a row but with the account.
- **Client**: the automatic upload and the Saves page's controls send and take the rows with the save, inside the files that `scripts/checks/account-contained.test.ts` allows. The Feats screen reads the device's rows and never names an account.
- **Docs in the same change**: `PRIVACY.md` (what the server stores), the Accounts section of `docs/architecture.md`, and the standing decision in `docs/phases/STATUS.md`, which says that an account is for the online save only.
- **Exit**: two devices that earned different feats both hold all of them after a sync, whichever save the player keeps.

## 8. A list for each campaign and cycle

Not built. After sections 1 to 7, each campaign and cycle with no printed list gets a feat set of the app's own in the booklets' pattern: one twist for each scenario that suggests another deck or style, a few across its scenarios, and for a campaign the limits Faithful Company and No One Left Behind already name. The sets for Ered Mithrin and Dream-chaser are their printed lists. Each set is its own section of the Feats screen with its own seal, is closed when released, and follows The first set of feats' rules. A twist is written from the scenario's own cards and its file in `docs/scenarios/`, and each needs one fact at most. A scenario with a Nightmare deck may get a second twist that only its Nightmare cards make possible, in the Nightmare family's iron.

## Open for the user

- **The pictures are machine-made.** They are in the repository so the build can use them; say if a person should redraw them, or if any emblem should change.
- **The words.** Achievements for the printed lists and Feats for the app's own, on one Feats screen. Say if the screen should have another name.
