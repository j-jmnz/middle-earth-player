# Plan: achievements and feats

The app records what a player has done: the achievement lists the campaign booklets print, and feats of its own for the short, middle and long term. They are earned on the device; an account only keeps a copy (`docs/architecture.md`, Accounts). No rule of play, save or golden changes.

Sections 1 to 7 are run by `orchestrator` in order. Section 8 is one run for each campaign or cycle, after the first seven.

## Decisions

- **An account may hold achievements and feats** (user instruction, 2026-12-08; `docs/brief.md`, Persistence and shipping). Sign-in stays on Settings, Saves.
- The rest are the agent's recommendations of 2026-12-09, from the research under Sources:
  - **Two words.** An *achievement* is an entry of a printed list, with its printed name and text. A *feat* is the app's own, and no screen shows one as printed.
  - **One screen, Feats**, with two parts: the feats, and the printed lists.
  - **No points, ranks or rarity figures.** The app has one player and no server in the play loop.
  - **Nothing is hidden.** A feat shows its name and full condition before it is earned. A printed achievement that names a late card shows once its scenario is reached.
  - **No feat repeats another.** A condition that every win meets, or that another feat already gives, is not a feat. A win with one deck is just a win.
  - **No feat for a loss or for luck.** A counted feat counts different things (scenarios, heroes, decks), so each step is a new way to play.
  - **Two exceptions count repetition** (user instruction, 2026-12-09): A Hundred Victories counts wins and the Slayer family counts enemies destroyed, across all games and with no time limit. No other feat does.
  - **Nothing can be missed.** Another game can always earn a feat; no save or campaign choice closes one.
  - **Easy counts.** A feat is earned on any difficulty unless its condition names one, and a Nightmare win counts wherever a Normal win does.
  - **An earned feat is kept** through a restore, a sync and a new set. Only Undo of the move that earned it removes it.
  - **Feats are told at the end of a game**, on the Resolution and the standalone outcome, once, with no more motion than the score has. Play is not interrupted.
  - **The player decides.** The Feats setting is On, Quiet (nothing is told; the screen stays) or Off (the way in is hidden too). Feats are recorded in all three. A progress line at the end of a game is a second setting, off at first.
  - **No clock or calendar.** No feat reads the date or the time, so there are no streaks, daily tasks, events or deadlines. The date a feat was earned is shown and nothing reads it.
  - **A feat is a record.** It unlocks nothing and changes nothing in play.
  - **The app does not call the player back.** Outside the Feats screen there is no notification, dot, count or badge, and no text about what is left.
  - **Progress is what the player did.** It starts at nothing and only games move it. The screen says how many feats are earned, with no total or percentage.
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

## What players do and why

Read online on 2026-12-09. The system is engaging and satisfying, with nothing predatory, obscure or based on time (user instruction, 2026-12-09). Each row gives the finding's strength, since several well-known ones are weak.

| Finding | Source | Strength | What the plan does |
| --- | --- | --- | --- |
| Enjoyment of a game comes from competence, autonomy and relatedness. | Ryan, Rigby and Przybylski 2006, https://selfdeterminationtheory.org/SDT/documents/2006_RyanRigbyPrzybylski_MandE.pdf | Strong, repeated | A feat marks a skill or a choice. The settings are the player's. |
| A reward that is expected and tied to doing a task lowers the wish to do it for itself; feedback that informs does not. | Deci, Koestner and Ryan 1999, https://leeds-faculty.colorado.edu/dahe7472/deci%201999.pdf | Strong for the direction; the size is disputed | A feat is worded as a record of what happened and gives nothing. |
| Counting an activity raises how much people do and lowers how much they enjoy it. | Etkin 2016, https://marketing.wharton.upenn.edu/wp-content/uploads/2016/10/Etkin-Jordan-11-12-15-Hidden-Cost.pdf | Good, one research group | Counts stay inside the Feats screen. The progress line at the end of a game starts off. |
| Effort rises near a goal, and also near a goal that was made to look near. | Kivetz and others 2006, https://business.columbia.edu/sites/default/files-efs/pubfiles/1200/goalgradient.pdf; Nunes and Drèze, endowed progress | Good; endowed progress repeats less well | A long feat has nearer ones on its way (a cycle before the set). Progress is not filled in advance. |
| An unfinished task pulls a person back to it. That it is remembered better is not supported. | Zeigarnik and Ovsiankina meta-analysis 2025, https://ideas.repec.org/a/pal/palcom/v12y2025i1d10.1057_s41599-025-05000-w.html | Return: good. Memory: not supported | No open list shows outside the Feats screen. |
| An experience is judged by its best moment and its end. | Peak-end meta-analysis, https://ideas.repec.org/a/eee/jobhdp/v170y2022ics0749597822000334.html | Good | Feats are told at the end of a game, after the score, win or loss. |
| Rich feedback raises felt competence and does not raise play time much. | Kao and others, https://spiral.imperial.ac.uk/entities/publication/253c32f5-d124-4a23-88b5-9aaaf114608d | Mixed | The telling is the picture, the name, the condition and one haptic. |
| Completion is one of the main reasons to play, and more so with age. | Quantic Foundry, https://www.gamedeveloper.com/game-platforms/survey-men-play-games-to-compete-women-play-to-complete | Large survey, self-report | The set is small and closed, so it can be finished. |
| Trophy hunters turn to short, easy games to raise their count. | PlayStation trophy study, https://ar5iv.labs.arxiv.org/html/2205.15163 | One large data set | No points or total across sets, so there is no count to raise. |
| Patterns that work against the player: grinding, playing by appointment, daily rewards, invested value, complete the collection. | Zagal, Björk and Lewis 2013, https://gup.ub.gu.se/file/101018; https://www.darkpattern.games/ | A list by designers; the idea is disputed (Deterding and others 2020, https://eprints.whiterose.ac.uk/156460/1/DiGRA_2020_paper_189.pdf) | Decisions closes each one but grinding, which the user allows for A Hundred Victories and the Slayer family. They never expire and give nothing, so no one has to grind. |
| A broken streak lowers the wish to go on, most when the break was not the person's fault. | Silverman and Barasch 2023, https://www.colorado.edu/business/faculty-research/2023/04/19/or-track-how-broken-streaks-affect-consumer-decisions | Good | No streaks. |
| Design for engagement is ethical when it serves the player's own aims and has no cost to stop. | Hodent, https://gamesbeat.com/fun-or-addictive-addressing-warranted-concerns-while-avoiding-moral-panics-around-video-games-celia-hodent/; Calm Technology, https://calmtech.com/ | Practice, not a study | A pause of a month or a year loses nothing. The app asks for attention at the end of a game only. |

### The test of a feat

A feat joins a set when every answer is yes. A Hundred Victories and the Slayer family are the user's exceptions to the first question.

- Does it name a skill, a choice or a new way to play?
- Does its description give the whole condition in the game's words?
- Can it be earned alone, offline, this week or next year?
- Is a game played for it still a good game?
- Does a player who never opens Feats lose nothing?

## The first set of feats

Four tiers by how long a feat takes, and three families: Nightmare, Slayer and Kindred. The time words are the plan's; the screen names the tiers without them (section 4). The numbers in a condition are first values; section 3 tries each against the golden games and the runs of a real save, and a feat that almost every win or almost no win earns is changed there. The picture of each is `assets/images/feats/<id>.png`.

### Stone, for the first games

| Id | Name | Condition |
| --- | --- | --- |
| `the-road-goes-ever-on` | The Road Goes Ever On | Finish a game, won or lost. |
| `a-light-in-dark-places` | A Light in Dark Places | Win a scenario. |
| `gathering-of-the-company` | Gathering of the Company | Win with a deck you built, imported or changed. |
| `lone-wanderer` | Lone Wanderer | Quest successfully with one character committed. |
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
| `stand-together` | Stand Together | Defend an attack against each player with the same character in one combat phase. |
| `mighty-blow` | Mighty Blow | Destroy an enemy with one attack of 12 or more. |
| `a-better-road` | A Better Road | Win a scenario again with a better score than your best. |
| `back-again` | Back Again | Win a scenario again with no hero of your earlier win. |
| `many-paths` | Many Paths | Win with five different decks. |
| `journeys-end` | Journey's End | Complete a campaign. |
| `a-cycle-complete` | A Cycle Complete | Win every scenario of one cycle. |

### Gold, for months of play

| Id | Name | Condition |
| --- | --- | --- |
| `a-hundred-victories` | A Hundred Victories | Win 100 games. |
| `a-victory-in-every-land` | A Victory in Every Land | Win one scenario of each cycle and campaign of the set. |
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
| `alone-in-the-night` | Alone in the Night | Win a Nightmare game with one hero left in play. |
| `not-one-lost` | Not One Lost | Win a Nightmare game with no hero destroyed. |
| `before-the-dawn` | Before the Dawn | Win a Nightmare game in six rounds or fewer. |
| `under-the-eye` | Under the Eye | Win a Nightmare game with each player's threat at 35 or lower. |
| `one-banner-in-the-night` | One Banner in the Night | Win a Nightmare game with heroes of one sphere only. |
| `the-same-company` | The Same Company | Win a scenario in Normal and in Nightmare with the same heroes. |
| `a-cycle-of-nights` | A Cycle of Nights | Win every Nightmare scenario of one cycle or campaign. |
| `through-shadow` | Through Shadow | Win 10 different Nightmare scenarios. |
| `unbroken-by-shadow` | Unbroken by Shadow | Win every Nightmare scenario of the set. |

### Slayer, in old bronze

A family for the enemies a player destroys, counted by the enemy's printed trait across all games (user instruction, 2026-12-09). Each count asks for about 20 games of the scenarios that deal the trait (user instruction, 2026-12-09): the first values assume a game destroys half the copies of the trait in its encounter deck, and leave out the enemies that cannot be destroyed. An enemy with two traits counts for both. Each Balrog that a playable scenario deals is Indestructible, so Flame of Udûn asks for a win over one, not its destruction.

| Id | Name | Condition |
| --- | --- | --- |
| `orc-slayer` | Orc Slayer | Destroy 100 Orc enemies. |
| `goblin-slayer` | Goblin Slayer | Destroy 80 Goblin enemies. |
| `spider-slayer` | Spider Slayer | Destroy 50 Spider enemies. |
| `warg-slayer` | Warg Slayer | Destroy 45 Warg enemies. |
| `troll-slayer` | Troll Slayer | Destroy 25 Troll enemies. |
| `barrow-bane` | Barrow-bane | Destroy 100 Undead enemies. |
| `scourge-of-the-corsairs` | Scourge of the Corsairs | Destroy 200 Corsair enemies. |
| `ringwraith-slayer` | Ringwraith Slayer | Destroy 25 Nazgûl enemies. |
| `dragon-slayer` | Dragon Slayer | Destroy a Dragon enemy. |
| `flame-of-udun` | Flame of Udûn | Win a game with a Balrog enemy in play at the end. |
| `foe-hammer` | Foe-hammer | Earn every other Slayer feat. |

### Kindred, in carved bone

A family for a win with a deck of one people (user instruction, 2026-12-09). As in the sphere feats, "only" covers every hero in the game, and the game needs two heroes or more. Kin and Company in Silver leads into it.

| Id | Name | Condition |
| --- | --- | --- |
| `durins-folk` | Durin's Folk | Win with only Dwarf heroes. |
| `riders-of-the-mark` | Riders of the Mark | Win with only Rohan heroes. |
| `men-of-gondor` | Men of Gondor | Win with only Gondor heroes. |
| `the-firstborn` | The Firstborn | Win with only Noldor heroes. |
| `under-leaf-and-bough` | Under Leaf and Bough | Win with only Silvan heroes. |
| `stout-hearts` | Stout Hearts | Win with only Hobbit heroes. |
| `rangers-of-the-north` | Rangers of the North | Win with only Dúnedain heroes. |
| `men-of-dale` | Men of Dale | Win with only Dale heroes. |
| `shepherds-of-the-trees` | Shepherds of the Trees | Win with only Ent heroes. |
| `the-last-alliance` | The Last Alliance | Earn every other Kindred feat. |

### Mithril, the last one

| Id | Name | Condition |
| --- | --- | --- |
| `true-silver` | True-silver | Earn every other feat of the first set, the Nightmare, Slayer and Kindred families included. |

"Of the set" is the list of scenarios and campaigns playable when the set is released, written into the catalogue then, so later content does not move a finished feat.

## 1. The facts of a finished game

Not built. A run (`RunRecord`, `src/campaign/runs.ts`) says who won, the heroes, the rounds, the threats and the score. The feats also need what happened during the game and how it was set up.

- **Setup facts on the run**: the difficulty, the mode cards, and for each seat the deck's id, whether it is a pre-built deck unchanged, and the products its player cards come from (for a small-pool win). `runOf` takes them from the dealt loadout. A run written before this has none, and a feat that needs one is not given for it.
- **Play facts**: a pure fold over the engine's steps (`EngineStep`, `src/rules/core/intents.ts`) that keeps only what a condition reads: the largest quest margin, enemies destroyed by phase and by attack with the attackers and the attack total, enemies destroyed by printed trait, the traits of the enemies in play at the end, the characters committed to each quest, each defence with its defender's owner and the attacked player, defences with no damage by round, locations explored, characters destroyed, heroes left. A printed achievement adds its own counter beside these (section 6).
- **Where the fold runs**: over a replay of the finished game (`replay` with its observer, `src/campaign/replay.ts`), after the first paint of the Resolution, in slices of a few milliseconds, cached by the save. It reads the steps and changes nothing, so an Undo needs no care, the engine version does not move and every golden stays as it is. The facts are stored on the run as one JSON column.
- **Exit**: the fold has a test for each fact on a scene-kit layout; the golden suite checks that the fold over each golden's trail gives the same facts twice; the replay's time on the longest golden is measured and is in the commit body.

## 2. The catalogue and the judge

Not built.

- **The catalogue** is one typed list in code: id, set, tier, name, description, the condition as data, the multiplier, and the picture. A test fails when an id has no picture, two feats share a name, a name is also a printed achievement's name, or a description is longer than two lines at the largest text size. A test also fails when a condition reads a date or names something it unlocks, or when a feat outside A Hundred Victories and the Slayer family counts repetition.
- **A condition** is a small closed set of forms, not free code: a test of one run and its facts; a count of distinct runs that pass a test (by scenario, by hero, by deck); a best-of comparison with earlier runs of the same scenario; a test of a campaign log; all of a list earned. `pnpm effects render` is the model: a script prints each condition as English, and a test compares that English with the description, so the words and the logic cannot drift.
- **The judge** is a pure function from the catalogue, the runs and the campaign logs to the earned feats and each feat's progress. Progress is always derived and never stored.
- **Exit**: one test for each feat, earned and not earned, on built runs; no test plays a game (`.claude/rules/code-standards.md`, Test cost).

## 3. Storage and the first award

Not built.

- **A `feats` table in `user.db`**: the feat's id, when it was earned and the run that earned it. It is in every backup because the backup is the database.
- **The write**: when a run is written, the judge runs on the runs and adds the new rows in the same deferred work as the run record, flushed as that work is (`.claude/rules/code-standards.md`, Saving). Deleting a run on Undo deletes the rows that name it.
- **A restore merges and never removes**: `restoreBackup` keeps the union of the device's rows and the file's rows, with the earlier date for a feat in both.
- **The first award**: the first launch with this build runs the judge over the runs and logs already on the device. Those feats are told once, as one line that names the Feats screen, with no count and not one notice each.
- **What an earlier game can earn**: a finished game keeps its run and not its moves (`src/campaign/session.ts`, `src/campaign/standalone.ts`), so the first award gives each feat that reads only the run or the campaign log: the result, the scenario, the heroes, the rounds, the threats and the score. A feat that reads a play fact, a deck or the difficulty starts from the first game after this build. A game that is open at the update still has its moves, and its replay gives the play facts. From the code:
  - No One Left Behind reads the log's fallen lists (`fallenHeroesBySeat`, `src/campaign/log.ts`), so a completed campaign earns it. A hero that a boon brought back is on no list, so it does not stop the feat.
  - Faithful Company compares the heroes of each run of the campaign with those of its first run. A back-filled run lists the log's fellowship at the time the runs table was added, not the heroes dealt (`RunRecord`, `src/campaign/runs.ts`), so a campaign with a back-filled run does not earn it from the first award.
  - None Shall Fall and Last One Standing read characters destroyed in play. The run and the log do not keep them, so they start from the update.
  - An open game is replayed from its seed and intents (`saves.activeScenario` and `standalone_games.activeScenario`, `src/screens/data/user-schema.ts`), so its play facts are there when it ends.
- **Tuning**: a script in the scratchpad runs the judge over the golden games and a real save and prints the share of wins that earn each feat. The numbers of The first set of feats are set from it, and the result is in the commit body. A Slayer count is set so that about 20 games of the scenarios that deal its trait earn it.
- **Exit**: migration, restore and Undo tests; `PRIVACY.md` says that feats are stored on the device and are part of a backup.

## 4. The screens

Not built. `designer` writes the design first (section 5), then `implementer` builds, and `ux` reviews. The user holds the proposal, a design canvas of eight phone screens; this section says what they show.

### How the player opens Feats

- **A Feats capsule beside History** in the header of Campaigns and of Scenarios (`docs/design-system.md`, History). It is a word with no dot, count or badge. The dock gets no tab.
- **A feat in the Feats earned group** at the end of a game opens that feat's sheet; closing it returns to the outcome.
- **Settings, Playing** holds the two settings.

### The Feats screen

- A pushed route with Back, and a two-part control: Feats, Printed lists.
- **Two filter rows** under the control, with one choice in each. Show: All, Earned, Ahead. Kind: Every kind, then each tier and family; this row scrolls sideways. A filter only hides sections and rows: it changes no order, adds no count and does not sort by what is nearest to done. A filtered section shows all of its rows. An empty result says so in one line. A Clear filters control sits under every filtered list. The choice lasts while the app runs and is not saved.
- **Latest** is first when no filter is set: the last feat earned, with its date and scenario. A player with none reads that feats are recorded at the end of a game.
- **A section for each tier**, in the order stone, silver, gold, Nightmare, Slayer, Kindred, mithril, named on the screen First steps, Ways to play, Long roads, For Nightmare games, Foes destroyed, Decks of one people, The last one. Its header says how many are earned, with no total.
- **Earned feats are a shelf** of pictures with their names, in the order earned. **Feats ahead are rows** under it in the order of the common path: the picture in grey, the name, the full condition, and for a counted feat its progress. A section shows its first rows and a Show more control for the rest.
- A player who has no Nightmare win sees the Nightmare section as one closed row.

### A feat's sheet

- **Earned**: the picture, the tier and Earned, the name, the condition, then the record: the date, the scenario, the decks, the game (decks, difficulty, rounds), and See this game in History, as a journal entry would.
- **Ahead**: the picture in grey, the tier and Not earned, the name, the condition, the progress, then four lines: what counts, which of the player's games already count, Time limit: none, Does it unlock anything: no.

### The end of a game

- The Resolution and the standalone outcome show a Feats earned group under the score: the picture, the name and the condition of each. It appears when the facts are ready, moves no control already on the screen, and has one haptic, no sound and no full-screen motion.
- A game that earned none shows nothing about feats.
- With the progress setting on, one line under the group names a counted feat that this game moved.
- Outside a game (a deck feat, the first award) the toast (`src/screens/kit/toast.ts`) carries one line; the screen reader hears it through the polite live region.

### The settings for feats

- **Feats**: On, Quiet or Off. Quiet hides the group and the toast; Off hides the capsule too.
- **Progress at the end of a game**: On, Off. It starts Off.
- A note under them says what feats do not do: notify, expire, read the clock, or change play.

### Exit of the screens

`pnpm browser shot` of Feats in both themes, at the largest text size and on a narrow phone; the Resolution with none, one and five feats; each value of the two settings; Feats with a filter set, with a result and with none; screen-reader labels say the name, the tier in words, and earned or not earned. `ux` checks each screen against The test of a feat and the Decisions.

## 5. The pictures

Built: a picture for each feat of the first set and three seals for the printed lists, in `assets/images/feats/`, PNG with a clear background, made with Higgsfield on 2026-12-09 (GPT Image 2.6 at its highest quality and size), then trimmed and reduced. A feat's file is its id; `seal-ered-mithrin`, `seal-dream-chaser` and `seal-campaign` are the printed lists' seals.

- **The recipe** (user instructions, 2026-12-09: rough, as if dug out of a lost civilization; metal with a soft sheen, old and not polished; stone with more contrast; each badge broken in its own way). Each is one object, front view, centred, with no words, people or faces, so it stays within `docs/design-system.md` (Direction): objects, not scenes. Each looks like a find in a museum: pitted, chipped, with earth in the hollows, with no glow, no sparkle and no mirror reflection. Each badge has its own broken outline (a chip, a crack, a bent or worn edge), so no two of one tier have the same shape. Stone is a weathered dark slate disc with a bright pale inlay and a notched ring, high in contrast. Silver is a hand-struck medallion with dark tarnish in the hollows and a soft satin sheen where it is rubbed. Gold is the same in warm old gold with a worn beaded rim. Kindred is a yellowed carved bone disc with fine cracks and a rim of twisted rope. Slayer is a thick cast bronze disc with green verdigris in the hollows, rubbed to a soft brown-gold sheen on the relief, with a rim of blunt teeth. Nightmare is a rusted black iron disc with a spiked rim, its spikes snapped, bent or missing, and dull red enamel in its grooves; red is the enemy's (`docs/design-system.md`, Direction). Mithril is the highest reward, so it is the brightest: a pale silver-white star of eight points that never tarnishes, with a clear cool lustre on the points and the mail rings and only faint grey in the deepest hollows (user instruction, 2026-12-09). A printed list is a dried, cracked wax seal on a scrap of parchment, since parchment is what gets recorded.
- **A new picture** is made from an earlier one of its tier as the reference image, with the prompt "Same excavated artefact as the reference image … Replace the emblem with: <one object>", so a later set matches.
- **Tier and state without colour**: the rim's shape tells the tier, and its word is in the row. A feat not earned is its picture in grey at part strength with the words Not earned; a counted feat shows its progress line on the Feats screen.
- **Not built**: a Feats section in `docs/design-system.md` (sizes, the locked treatment, the Resolution group, the Light theme's ground under a dark medallion); a contrast check of each locked picture against both grounds; the pictures' credit line on the About page; smaller files for the list rows if the web export's size test asks for them.

## 6. The printed achievement lists

Not built. The text is the booklet's (`.claude/rules/authority.md`, Authority).

- **Data**: a rule span for each list in `data/rules/index.json`, and the build writes one entry for each achievement (list, part, printed name, printed text). The names and texts are quoted, never reworded.
- **Reading**: each achievement is read like a card line. Its condition is a record over the run's facts, the campaign log, or a counter added to the fold for it, with a test from the printed line. A reading the text does not settle is an open point, researched and written in the scenario's or the box's file.
- **Player counts**: the app has one or two decks, so a line with a number for each count of players uses the first two.
- **A line the app cannot decide** (it needs a card or a mode the app does not have, or a judgement no state holds) keeps a checkbox the player ticks by hand, as on paper, and the row says so. A test lists these lines; the list only shrinks.
- **Screen**: the Printed lists part of Feats holds one parchment sheet for each booklet with the list's seal, the printed order, a check for each line, how many are done with no total, and Campaign-only as its own part. A campaign-only line reads the campaign's log, so a second campaign can earn what the first did not.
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
- **The Slayer counts.** Each is a first value for about 20 games. Section 3 measures real games and sets each count to that target.
- **The words.** Achievements for the printed lists and Feats for the app's own, on one Feats screen. Say if the screen should have another name.
