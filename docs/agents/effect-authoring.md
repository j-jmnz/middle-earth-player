# Authoring effect records

Every deck-legal player card is automated (user decision, 2026-10-26), and so is every card a playable scenario deals; the
Messenger of the King cards (pack MotKA and the contract 22134) are out of scope (`outOfScope` in `data/overrides.json`).
This is the cookbook for turning a card's printed lines into effect records. The schema is the authority:
`src/catalog/effect-schema.ts` (record, timings, triggers, costs, limits) and its parts `effect-schema-verbs.ts`,
`-pick.ts`, `-conditions.ts`, `-stats.ts`, `-amount.ts`, plus `src/catalog/families/<family>.ts`. Every field there has a
comment saying what the engine does with it, so this page groups the vocabulary by what an author needs and does not list
it. If a line needs something the schema does not have, leave the line open and report it; do not bend a verb to mean
something else.

## Workflow

1. `pnpm effects draft <scenario-id | starter-deck-id | pack | code,code,...>` writes `.agent/drafts/<code>.md` for each card
   with a printed line no record owns: the line ids, the card text, DragnCards' automation (a hint about intent, never a
   rule), related rules text, and for each line the id its record takes and either the records that own the same text on
   another card or the nearest existing records. The vocabulary is one shared `.agent/drafts/vocabulary.md`. `--all` drafts
   covered lines too.
2. Write the records (see Where records live).
3. `pnpm effects open` rewrites `src/effects/open-lines.ts`, the list of printed lines with no record. The coverage test
   compares it with the data, so run it after adding or removing records.
4. Check: `pnpm typecheck`, `pnpm vitest run src/effects scripts/checks/effect-coverage.test.ts`, and
   `pnpm test smoke <code> <code> ...` for the cards you wrote. Card-smoke plays a
   seeded game with the card in hand or on the table and fails on a throw, a refusal or `state.failure`; it shows the
   records run, not that they do what the card says. For that, write a test next to the family
   (`src/rules/families/<family>/index.test.ts`) that names the rule ids it implements.

`scripts/checks/effect-coverage.test.ts` is the gate: every printed line of a card a playable scenario deals (`src/campaign/playable.ts`)
or of a deck-legal player card is owned by a record that names it in `lines`, by a keyword the engine reads (a line that is
only keywords needs no record), or by an `inert` entry in the printed-text ledger (`data/printed`). A record names lines of
its own card, and the timing of the record matches the line's label. If one sentence pattern repeats on many cards, it
belongs in a template (`scripts/data/effects/*-templates.ts`), not in more authored records.

## Where records live

Generated records (`src/effects/generated`, written by `pnpm data build` from the templates) and authored ones are merged in
`src/effects/index.ts`. The authored files are listed by the barrel `src/effects/generated/authored.ts`, which `pnpm data build` writes from
`src/effects/authored/` (where a scenario's file lives is in `docs/architecture.md`, Effects; in campaign order); a new scenario file needs no edit to `index.ts`. An authored record with the id of a generated one replaces it; list that id in the file's `REPLACES`
with the reason, and the coverage test checks that no other id is replaced.

- `src/effects/authored/pool/<PACK>.ts`: a player card's lines that no template reads and no family owns (`RECORDS`,
  `REPLACES`). The pack is the card's `data/cards/<PACK>.json`; a new pack file is added to `pool/index.ts`.
- `src/effects/authored/families/<family>.ts`: records written with a mechanic family (below).
- A scenario's authored file (`docs/architecture.md`, Effects): the cards of a scenario box (`fellowship-of-the-ring.ts` holds scenarios 1 and 2
  and the starter lists, `flight-to-the-ford.ts`, `the-ring-goes-south.ts`). The `burden` and `south` families' records
  live here, with their scenarios. A scenario becomes playable (`playable.ts`) when none of its dealt cards has an open line.

Family and scenario files are TypeScript, so local constants for a repeated filter or a small builder are fine; pool files
are one JSON-shaped record per line. Record ids are unique across every file.

## Templates and copied lines

A sentence printed on several cards is a template (`scripts/data/effects/*-templates.ts`), not more authored records. A line
printed the same as a line another card's record already owns is a copy, not a record typed again.

- A template that comes to read a line an authored record owns writes that record itself. `scripts/checks/effect-migration.test.ts`
  fails while an authored record is deep-equal to the generated record of its id (delete the authored one), differs from it
  without a `REPLACES` entry, or shares a line with a generated record of another id.
- The golden games store parts of the records they play: a won game's `state.resolution` holds the campaign card's Resolution
  instructions. So a template writes the shape the playable scenarios' records already use, key order included, and a
  played record whose shape it cannot match stays authored, in `REPLACES` with the reason. A golden that moves means the two
  shapes differ in meaning.
- A constant or triggered template reads a line only when no earlier unread line of that timing comes before it on the card
  (`unreadBefore` in the template context): `generate.ts` does not reserve numbers for unread unlabelled lines, so a template
  there could take an authored record's id. A line the ledger marks `inert` is not read either.
- A card's records of one timing resolve in printed order (`recordInstructions` in `src/catalog/scenario-data.ts`), whether
  they are generated or authored.
- A copy is `copyLine(from, to)` or `copyLines(fromCode, toCode, ...positions)` inside `withCopies([...])`
  (`src/effects/authored/reprint.ts`); a whole reprinted card is `reprint(records, from, to)`. The copy takes the target's
  card code, line ids and the number its line has on the target, from printed order. The source must be an authored record
  in the same list or in `pool`, and a card whose records of one timing live in several files is not copied this way.
  `src/effects/copies.test.ts` fails when a copied pair's two ledger lines no longer read the same.
- A copy compares both lines with each card's own name as `{self}`. It refuses a source record that holds its own card code in a field other than `id`, `cardCode` and `lines`, and one that names its own card when the two cards' names differ (a same-named reprint passes): a copy changes only the code, the line ids and the id, so such a record is written again for the target card.
- `pnpm effects draft` groups a batch's twins: the first line is written, the others take it with `copyLine` (record ids named). A twin owned in another file prints the `copyLine` and the `{ pool: ALIAS }` import, which makes the pool file's records a source (`withCopies` reads `pool`).

## The record

```ts
{ "id": "<code>:<timing>:<n>", "cardCode": "<code>", "lines": ["<code>:A:2"], "timing": "response", "trigger": "...", ...,
  "instructions": [...] }
```

- `lines` names the printed lines the record implements, as `<code>:<side>:<n>` (ids from the draft). One line can need
  several records (a constant and a Response on one line); one record names several lines only when they are one ability.
- `<n>` counts records of that timing on the card, in text order (front, then side B, then shadow), from 1.
- Timing from the label: `Action:` (also `Planning/Quest/Travel/Encounter/Combat/Refresh/Resource Action:`) `action`,
  `Response:` `response`, `Forced:` `forced`, `When Revealed:` `whenRevealed`, `Setup:` `setup`, `Travel:` `travel`,
  `Shadow:` `shadow`. No label is `constant`, or `triggered` for a mandatory effect not printed as Forced (it resolves
  before Forced effects on the same event). A campaign card's Setup and Resolution are `campaignSetup` and `resolution`.
  The schema lists the rest.
- `trigger` is required on `forced`, `triggered` and `response` and only there. An event's own Action is `action`; its printed
  cost is paid by playing it. An event's Response adds `"cost": {"kind": "playEvent"}` (`01037:response:1`, Swift Strike).
- `limit`: `oncePerRound`, `oncePerPhase`, `twicePer...`, `oncePerAttack`, `oncePerGame`, the `Group` limits that count every
  copy of the card, `oncePerRoundEachPlayer`. `"anyPlayer": true` for "Any player may trigger this action/response".
- `condition` gates the record; `cancel` is the paid cancel the first player may offer; `uncancelable` says when nothing
  may cancel it.
- `fromHand: true` marks an Action or Response of a card that is not an event as used from its owner's hand, and only there
  ("put ~ into play from your hand"): `01019:response:1` (Brok Ironfist) is `fromHand` with `[{"verb":"PutIntoPlay"}]`.
  An ability on the card in hand that is not an Action, such as a play restriction or a discount, is a `constant`.

## Which card an instruction acts on

- A `Pick` chooses a card or a player; the instructions after it act on the last picked (`target` defaults to `picked`). A
  pick with one candidate is taken without asking; with none, it picks nothing and later verbs do nothing.
  `{ "verb": "Pick", "pick": { "type": "player", "control": "any" } }` picks a player, and verbs with `"who": "picked"`
  then act for that player (`01012:action:1`, Beravor).
- Card references (`target`, `of`, `card`, `subject`): `self` (the source), `host` (the card the source is attached to),
  `picked`, `subject` (the card the answered event is about), `other` (the second card the event names: the enemy a
  character defends against or attacks, the enemy an attack destroyed), `attacker`, `defender`, `activeLocation`.
  Each verb's schema comment says which of these it takes.
- `Each { pick, instructions }` runs the instructions once per matching card, each as the picked card, with no choice; with
  `upTo` the actor chooses up to that many of them instead. `ForEachPlayer` runs instructions for each player. `Choose`
  offers options ("choose one: ..."), each with its own `requires`. `Repeat`, `Delay` (until the end of the phase or round,
  or `endOfAttack`, `questSucceeded`) and `AfterAttack` hold instructions of their own.
- A cost that chooses a card ("Exhaust a Dwarf character to ...", "Discard a card from your hand to ...") is the first
  instructions, with a `canPick` condition that it can be paid (`01011:action:1`, Glorfindel).

## Pick filters

`type` and `control` (`you`, `any`, `other`) are required. The rest narrow by what a rules text says; the schema file groups
them with comments:

- Identity: `trait`, `traits`, `notTraits`, `names`, `exceptNames`, `sphere`, `spheres`, `printedIcon`, `unique`,
  `nonUnique`, `keyword` (printed or gained), `printedKeyword`, `cardType`, `cost`, `maxCost`, `minCost`.
- State: `state` (ready, exhausted), `damaged`, `committed`, `attacking`, `defending`, `hasAttachment`, `attachedTo`,
  `hasResources`, `active` (an active location), `engaged: "you" | "other"` and `staging` / `stagingOnly` for enemies.
- Zone: `from` (play by default; hand, discard, deck with `top`, victory, loot), `looked` (only the cards an earlier verb
  looked at or discarded), `intoPlay` (the card is going to be put into play: a unique card already in play is not offered).
- Relations: `sharesTrait` is `self`, `host`, `other`, `activeLocation` or `attackingEnemy` (never the card itself and
  counting a Trait gained from an attachment): `12138:action:1` (an ally from the top 5 that shares a Trait with the source),
  `06035:response:1` (an enemy that shares a Trait with the one just destroyed). `other: true` is "another", `different`
  leaves out cards this effect already picked.
- `who: "firstPlayer"` when the card says the first player chooses.

The same filter counts cards (an amount, a `count` condition), names the holders of a constant modifier and says which
cards an event is heard about (`subject`). A family that needs a new filter adds it to `effect-schema-pick.ts` with a
comment naming the file that reads it.

## Amounts

A number, or an object the engine reads when the instruction runs: `{ "count": <pick> }`, `{ "stat": "attack", "of":
"subject" }` (stats include willpower, attack, defense, threat, hitPoints, engagementCost, questPoints, damage, resources,
progress, cost, threatCost, attachments; `printed` reads the printed value), `{ "x": true }`, `{ "players": true }`,
`{ "threat": "actor" | "tens" }`, `{ "hand": true }`, `{ "dealt": true }`, each with optional `times`, `plus`, `limit`
(`negative` makes it come out below 0). A printed number on a verb that moves or deals something is at least 1; a read one
may come to 0 and then nothing happens. `ChooseX` and `ChooseAmount` let the player choose the X.

## Conditions

`condition` on a record, or `when` on any instruction. `phase`, `threat` (`min` for Valour, `max` for Secrecy), `count`,
`canPick`, `matches` (the source, host, subject, picked card... fits a filter), `sourceIn` (where the source is now), `step`
and `combatStep` (where the round is), `attacking` (read while a stat is read), `faceUp` (a contract's side), and many more
by what cards ask; combine with `not`, `all` and `any` (one level deep).

## Triggers and stat flags

Responses and Forced effects hear an event (`trigger`) about a card (`subject`): `"self"` for "After ~ ...", `"host"` for
"After attached hero ...", or a filter for "After a Silvan ally ..." (read from the source controller's side). `eventSeat:
"you"` for "After you ..." (the event happened to the card's controller), `"other"` for another player. Without `subject`
an event about one card is heard by that card only. The core triggers are in `effect-schema.ts` (play, leave play,
committed, quest result, declared attacker or defender, attack destroyed or resolved, engaged, traveled, staging,
revealed, damaged and healed, phase boundaries) and each family adds its own to `TRIGGERS`; the comment on each says which
card it is about. The cancel windows are `whenRevealedPending`, `shadowPending`, `encounterRevealed` and `damageDealt`,
where `CancelEffect` or `CancelDamage` answers.

A flag is a `ModifyStat` with amount 1 on a stat that names it: `until: "whileSourceInPlay"` for a constant,
`endOfPhase` / `endOfRound` / `endOfAttack` for a lasting effect. Whose stat changes is `target` (default the source; `host`,
`picked`, `table`, a seat...) or `holders`, a filter ("Each Outlands character you control gets +1 Attack"). Flags that
the card text names directly: `sentinel`, `ranged`, `noExhaustQuest` / `Attack` / `Defend`, `cannotQuest`, `cannotAttack`,
`cannotDefend`, `cannotHaveAttachments`, `doesNotReady`, `noThreatContribution`, `extraResource`, `extraDraw`. The
families add many more (`FLAGS`); a rule a constant sets for the whole table (there can be 2 active locations, the players
must travel) is a flag on `table`, so the engine reads it from the state alone. `EntersPlayExhausted`, `GrantTrait` and
`GrantIcon` are verbs.

## Patterns

Attachment hosts. "Attach to a Dale or Dwarf character." `hosts` is a list of filters, any of which a host may match
("a hero or Gandalf" is two filters; "a location" is `{"type":"location","control":"any"}`); `limitPerHost` is "Limit 1 per
hero". `AttachesTo` also takes `host.kind: "quest"` and `"ringBearer"`. Restricted is a keyword the engine reads; the word
needs no record. Traps and attachments played unattached use `PlayInto` (`10124:constant:1`, onto a threat dial).

```json
{"id":"19120:constant:1","cardCode":"19120","lines":["19120:A:1"],"timing":"constant","instructions":[{"verb":"AttachesTo","host":{"kind":"character"},"hosts":[{"type":"character","control":"any","traits":["Dale","Dwarf"]}]}]}
```

Static stats. "Attached hero gets +1 Attack (+2 Attack instead if attached hero is a Dwarf.)" is two `ModifyStat`s with
opposite `when`s (`01041:constant:2`). "~ gets +1 Defense for each enemy engaged with you" is
`"amount": {"count": {"type":"enemy","control":"any","engaged":"you"}}`. A stat that holds only in an attack is a
`when: {"kind":"attacking", "enemy": {...}}` (`01039:constant:2`: +1 Attack against an Orc). A constant that works only while the host is the active location uses `{"kind":"hostActive"}` (`04103:constant:2`).

Cost payment. A cost is one object or a list paid together (`exhaustSelf`, `exhaustHost`, `discardSelf`, `resources` with
`from: "self"` or `"host"`, `raiseThreat`, `damageSelf`, `discardDeckTop`, `playEvent`...; see `costSchema`).

```json
{"id":"131011:action:1","cardCode":"131011","lines":["131011:A:2"],"timing":"action","cost":{"kind":"discardSelf"},"condition":{"kind":"matches","card":"host","pick":{"type":"hero","control":"any","state":"exhausted"}},"instructions":[{"verb":"Ready","target":"host"}]}
```

Responses. "After a Silvan ally enters play, ..." is `trigger: "enteredPlay"` with a `subject` filter and instructions on
`target: "subject"`. "Response: After ~ participates in an attack that destroys an enemy" is `attackDestroyed` with
`subject: "self"` or `"host"` (`01005:response:1`, `01039:response:1`); "After you engage an enemy" is `engaged` with
`eventSeat: "you"`; `145012:response:1` answers `optionallyEngaged` and declares an attack with the host.

Putting a card into play. `PutIntoPlay` is the one verb: from a hand, discard pile or deck, without paying or playing it
(no cost, no play restriction; a unique card already in play stays where it is). `card` says which (the source by default,
`picked`, `subject`, `host`), `who` the controller, `exhausted`, `committed` and `damage` its terms, and `until` with `then`
(`returnToHand`, `shuffleIntoDeck`, `discard`) the end-of-phase or end-of-round return, so no `Delay` is needed. An
attachment takes a `host` filter and goes on a card the actor chooses among those it may be attached to, and a Guarded
attachment is guarded first (wor.guarded-x). Examples: `01054:action:1` (a hero from the discard pile), `02053:response:1`
(the destroyed hero, with 1 damage), `10085:action:1` (`PutIntoPlayFromHand`: up to 2 allies from any hands, back at the end
of the phase). The older `MovePicked` with `to: "play"` still runs in existing records; new ones use `PutIntoPlay`.

Moving and searching. "Search the top 5 cards of your deck for a Silvan ally and add it to your hand" is a `Pick` with
`from: "deck"`, `top: 5`, `cardType` and `trait`, then `MovePicked` `to: "hand"` and `ShuffleDeck`. Looking at cards is
`LookAtTop`, ordering them `ArrangeTop` (`01067:action:1`, Gandalf's Search, looks at any player's deck). `MoveCard` moves a picked
or referenced player card between the zones; `Each` with `upTo` searches for several.

Attacks outside the attack step. `DeclareAttack` declares and resolves one attack now (`04131:action:1` into the staging
area); `OfferAttacks` and `ChooseAttackers` are the variants (attack family, attachments family). Attacks the engine makes
for an enemy are `ImmediateAttack`. Cancelling and moving damage are `CancelDamage` (`10004:response:1`) and `RedirectDamage`
(`131009:response:1`) in a Response to `damageDealt`; `CancelAttack` ends an attack in progress.

Costs and the play of a card. A constant on a card in hand sets how it is played: `PlayOnlyIf` (a condition),
`PlayFromDiscard`, `ReduceCost`, `PlayCost` (an additional cost), `PayDistinctHeroes`, `DeckLimit` and `InPlayLimit`. A
constant in play changes how other cards are paid for: `ReduceCostOf`, `IgnoreResourceMatch`, `PaysFor`, `PaysAsIcons`,
`CannotPayFor`, `GrantSecrecy`. A lasting discount for the next card is `ReduceNextCost` (`07002:action:1`, with `doomed`
to give the card Doomed); playing a card from the hand as part of an effect is `PlayFromHand`.

Contracts, side quests, the victory display. A contract's sides are `FlipCard` and the `faceUp` condition, with line ids that
name the side (`21074:forced:1`); its deckbuilding limits are `DeckRule` records (`22049:constant:1`). Player side quests
hear `questDefeated`; `Encounter.` is `EncounterKeyword`; `VictoryLimit` caps copies in the victory display.

Scenario cards. The encounter deck is `LookAtTop`, `PickEncounter`, `MoveEncounterCard`, `RevealEncounter`, `DiscardUntil`;
the burden deck and the Ring-bearer's life are `RevealBurden`, `MoveBurden`, `ReduceLife` (Flight to the Ford); a second
active location, the captive Ring-bearer and the Watcher are `MakeSetAsideActive`, `CaptureRingBearer` and the `extraActiveLocation`
and `mustTravel` flags on `table` (`142023:whenRevealed:1`, `142023:constant:1`).

## Mechanic families: engine and records together

Lines the core vocabulary could not express were worked by mechanic family: encounter, costs, quest, defense, attachments,
attack, play, deck, sidequests, misc, and for the saga box burden (the burden deck and the Ring-bearer's life, Flight to the
Ford), south (a second active location, the Ring-bearer facedown under an enemy, an enemy engaged with every player,
progress gates and caps; The Ring Goes South) and moria (damage tokens counting down on an objective, an enemy engaged with the
first player from the staging area, a hero given up for damage, burden objectives that attach to a hero; Journey in the Dark) and breaking (the Ring-bearer removed from the game, the staging area, quest stage and active location each seat has from stage 2B, progress that discards cards, a hero that falls into evil, skipped phases; Breaking of the Fellowship). Whoever takes a family adds the engine support and writes the records. A
family owns files that are composed by the `index.ts` next to them, so families do not edit the same lists:

- `src/catalog/families/<family>.ts` exports one `manifest` (`src/catalog/family-manifest.ts`): its `name`, `verbs` (zod `strictObject`s with
  `...when` from `effect-schema-conditions.ts`, each with a comment saying what the engine does), `triggers` (event names) and `flags`
  (stat flags `ModifyStat` can set). `families/index.ts` lists the manifests in `CATALOG_FAMILIES`, in the order written there, and builds
  `FAMILY_VERBS`, `FAMILY_TRIGGERS` and `FAMILY_FLAGS` from it; they join the verb union, the trigger enum and the stat enum.
  `families.test.ts` fails if two families add the same trigger or flag; a duplicate verb or condition kind fails when the schema loads. A
  new pick filter, condition kind or amount field goes in the shared `effect-schema-*.ts` file, with a comment naming the family file that reads it.
- The type checker refuses a union of about a thousand members (TS2590), so `MergedVerbs` (`src/catalog/effect-schema.ts`) types the verbs that
  hold only `when`, or only `code` and `when`, as one member each whose `verb` is the union of their names. A new verb of either shape adds no
  member. A verb with other fields adds one, and the union has a limit. Narrow such a verb with `InstructionOf<"Name">` (`effect-schema.ts`)
  where `Extract<Instruction, { verb: "Name" }>` would read nothing; it gives the merged member. A `verb ===` test does not remove a merged verb
  from the rest of a switch or an `if` chain, so end a chain that reads a field with a positive test of the verb, and give an exhaustive switch
  a `default`. A filter that reads a field of a merged verb needs an explicit type predicate (`step is InstructionOf<"Name">`).
- A verb that leaves a set-aside card the players must not see (a random pick left facedown, a facedown deck) is declared in its catalog manifest's
  `asideSecrets` (`AsideSecret`, `src/catalog/family-manifest.ts`: the instruction's fields that name the cards), so the table's Set aside list counts
  the card and never names it; `asideUnused` names the sets a verb parks there that are no part of the game. `scripts/checks/set-aside-sites.test.ts`
  fails while a function of `src/rules` that writes a set-aside destination, or draws with the seed in a file that reads the set-aside cards, is not
  listed in `scripts/checks/set-aside-sites.ts`. It reads source text: it does not see a destination in a variable, a call to a listed function from
  another file, a change inside a listed function, or a verb that hides a card where it lies with no draw. Check those by hand for a new verb.
- `src/rules/families/<family>/index.ts` exports one `manifest` (`src/rules/interpret/family-manifest.ts`): its `name`, the `verbs` its `run`
  answers and `run`, which resolves them and returns `null` for any other. `src/rules/families/index.ts` lists the manifests in
  `rulesFamilies()`, in play order (where two runners could answer, the first does); `interpret.ts` asks the families before the player verbs and
  the core switch. `src/rules/interpret/family-manifest.test.ts` fails when a declared verb has no runner, when a runner answers a verb no family
  declares, or when a manifest lists a verb its `run` returns `null` for. A declared verb that no runner executes (a constant's marker read from the
  effect records) or a runner verb the core schema declares goes in that test's two lists, with the file that handles it. Bigger families split into
  part files in the family's folder (`<family>/<part>.ts`). Tests go next to them (`<family>/index.test.ts`) and name the rule ids they implement.
- `src/effects/authored/families/<family>.ts` exports `RECORDS` and `REPLACES`, composed by that folder's `index.ts` (burden and
  south and moria have none: their records are in the scenario files). A card's other lines may have records in `pool/<PACK>.ts`.

- A manifest may add hooks the core calls: `settle: { before, after, sweep }` (steps of `settle` in `engine/machine.ts`; list the family in `SETTLE_ORDER`
  in `src/rules/families/index.ts` for each phase it has a hook for: explicit order keeps play deterministic, and an unlisted family throws at its first settle), `travel: { may, reach }`,
  `pick`, `condition` and `amount` (`src/rules/interpret/family-manifest.ts`, dispatched by `src/rules/interpret/family-hooks.ts`; `condition` and `amount` return
  `null` for what is not the family's). A hook returns a new state or the same one. `interpret/family-hooks.test.ts` shows each with a synthetic family.
- A campaign card's Setup verb that `src/campaign/start.ts` deals in Setup (`dealt`) or resolves after the quest card's Setup (`afterSetup`) is wrapped in
  flagged `setupRole: "dealt"` or `"afterSetup"` (`verbFlags`, `src/catalog/verb-flags.ts`) in its schema entry; `verb-sets.test.ts` pins the two sets.

Adding a family is therefore: the three files, one line in each of the three lists (`CATALOG_FAMILIES`, `rulesFamilies()`, authored), a test, and `pnpm effects open`.
Adding a verb to an existing family is the schema entry with its comment, a case in the family's `run` and its name in the rules manifest's `verbs`, and a test. Adding a
verb is engine work, never data. Bump `ENGINE_VERSION` (`src/rules/engine/version.ts`) when the change can move a game replayed from its intents.
A new verb extends an existing one where it can. Before adding one, read the draft's nearest records and run `git grep <rule-id> src/rules` for code that cites the same rule id. A new verb is flagged in its schema entry (`src/catalog/verb-flags.ts`): `setupRuns` when a quest card's Setup uses it, `runsInFrame` when a Shadow line uses it and it asks a player, pushes effects or picks a card a later instruction names, and `collection` when it takes a hero or a card from the player's collection; `verb-sets.test.ts` pins the sets. `scripts/checks/record-routes.test.ts` (in `pnpm test scenario`) fails, naming the record, on a quest card's Setup record that is neither run nor placed by the scenario's data, on a Shadow record with a verb only a frame runs that is not in `runsInFrame`, on a Shadow record that names a picked card outside a frame, and on a campaign card's Setup verb nothing reads. It does not catch a Shadow verb that runs outside a frame but pushes effects: a verb that places progress can explore a location whose Forced effect waits for a player, so flag it, and test the Shadow in a real attack that explores such a location (308030:A:3).

## Readings the review catches

Read each new record against these before the review. Each one is a card bug a review has found. A reading added here gets its tag in `scripts/data/effects/render/checks.ts`, so `pnpm effects render --checks` asks the judge about it.

- **"Side quest".** The words mean either kind, a player side quest or an encounter side quest (`mec108.side-quests`): a record counts or picks them with the pick filter `sideQuest: true`, not `cardType`.
- **"Then".** The part after "then" resolves only if the part before it did (`rr.then`). Give the later instructions the same condition, or put them on a `then` branch. A first part that can come up short (a discard of tokens, a draw, a discard from the deck) holds the rest with the condition `thenResolves`: test the case where it finds nothing.
- **"One player" or "any player".** Either phrase lets any player take it, not the first player: use a `Pick` of a player, or `ChooseCards` `who: "onePlayer"` in a Campaign Setup. "The first player" is the only phrase that means seat order.
- **"When Revealed: The first player ...".** The engine gives a When Revealed to the player who revealed the card, so a step with `control: "you"` acts for that seat, not the first player. Use `who: "firstPlayer"` on a `Pick` or `Choose`, `ActAs` with `who: "firstPlayer"` at the head, `control: "firstPlayer"` on `AttachSelf`, or an engine verb that reads `state.firstPlayer`.
- **"After a 'When Revealed' effect is canceled".** It hears only a cancel of a card that has a When Revealed effect: a revealed enemy with none, canceled by a Response, announces nothing (`announceCanceled`, nightmare family).
- **"Attached character", "attached hero".** These hold only while the host is that card type. A host can change type, as an objective ally does when it flips to its enemy side, so put the host's type in the record's condition.
- **"For any reason" and "cannot enter …".** The route must cover every way a card can arrive: discards made by player cards, searches, reshuffles, and both sides of a two-sided card.
- **"After X exhausts to …".** The event must exhaust the card: `exhaustedToDefend` for a defender, not the state `exhausted`. A card already exhausted that an effect makes defend, attack or quest did not exhaust to do it.
- **The trigger's scope.** "After a location is explored" hears a location explored in the staging area too (`locationExplored`), not only the active one (`activeExplored`). Check which zones the trigger's event is queued from.
- **The card's own name in a filter.** A count "for each copy of ~" or "~ chosen" counts cards with that printed title, not every chosen card.
- **An optional ability whose whole effect is barred.** A Response, an Action or an event must not be offered while another card's flag stops everything it does (`noResourcesPlaced` on "place 1 resource here"); this holds for an encounter card's Response and a player event as for a player card's Action: give it a `condition` on the flag. `pnpm effects render` prints a `note:` on such a record, saying whether it is offered while barred.
- **A Shadow's condition.** A Shadow record runs on the `when` of its instructions only (`combat/shadow.ts`, `resolveShadowCard`); a record-level `condition` on a `timing: "shadow"` record is never read, and `scripts/checks/record-routes.test.ts` fails on one. Put the condition on each instruction that depends on it.
- **A Travel cost gated by `when`.** A cost line that holds only in some state ("if there is 1 active location, exhaust a hero") carries the `when` on each of its instructions, and `travelCostUnpayable` (`interpret/restrictions.ts`) skips a line whose `when` does not hold: test that the location is a travel target in both states, with every hero exhausted.
- **"From out of play".** An add, a search or a return "from out of play" reads every out-of-play zone the card can lie in: set aside, the encounter discard pile, the victory display, a deck (`rr.in-play-and-out-of-play`), and the cards of a player's out-of-play deck. A card that is engaged or in play is another case the line names itself. Test one card from each zone (Ancient Marsh-dweller, 08098:A:1 and 08101:A:1).
- **"The engaged player".** The effect acts on the player the enemy is engaged with, not the first player and not the one who revealed it (`rr.engaged`): the pick or the actor is that player. Test it with the enemy engaged with the second player, the first player holding the token (Giant Swamp Adder 08104:A:2, Neekerbreekers 08105:A:1).
- **Same-moment Forced effects.** Two Forced effects on one event (a stage and an enemy that both answer the last time counter) resolve in the order the first player chooses, whoever controls the cards (`rr.forced`), and each resolves completely before the next starts. Test both orders the table can reach and the state each leaves (stage 4B of The Nîn-in-Eilph, 08101:B:2 with 08103:A:3).
- **A set fixed at a trigger's start.** "Trigger each ... in play" names its cards when the trigger starts, and each card resolves only if it is still in scope when its turn comes: a card that left play, or no longer holds the trait or the zone the line needs, is skipped (Scour, 08122:B:2; `rm.scour`). Test a card that leaves play while an earlier one resolves.
- **"Considered to be engaged".** An enemy that stays in the staging area but is considered to be engaged with a player still adds its Threat to the staging area: do not give it `noThreatContribution` unless its printed line says it does not contribute its Threat (`docs/brief.md`, Considered to be engaged).
- **"In play".** The staging area is in play (`rr.in-play-and-out-of-play`). A pick or a count of enemies reads only engaged enemies unless it says `staging: true`: "each enemy in play", "the Nazgûl in play" and an unscoped "enemy" need it. Test with the enemy in the staging area.
- **A stale picked card.** A step that reads the last picked card ("the discarded card's cost") runs after a step that can find nothing (an empty hand, an empty deck, no candidate). `DiscardRandomFromHand` adds `""` when it finds none, so the later step reads no card, never an earlier seat's. A new verb that remembers a card does the same. Test the record with an empty hand or deck for the second player.
- **An optional ability that can change nothing.** An Action, a Response or an event is not offered when its whole effect cannot happen, and its cost is not paid for nothing (`rr.triggered-ability`, `rr.cost`; `src/rules/player/potential.ts`). A record whose first Pick can have no candidate holds a `canPick` condition; a Forced effect that moves something from a pool holds one too. Test the case with nothing to act on: an empty deck, no damage to heal, a ready card to ready. The engine checks this only for player cards, so an encounter or quest card's Response holds the condition on its record (07063:response:1).
- **Whose card.** "You control", "a player attachment", "a card you control" leave out an encounter card attached to the same host: the pick takes `controlled`. A count of copies that may have no controller (a card attached to an objective or to the Ring-bearer) counts by `type`, not with a filter of controlled cards. "Another" leaves out the source.
- **A sphere.** A character that gains a resource icon belongs to that sphere in a filter too (`docs/brief.md`, Three layers). A text that lets resources pay as another sphere is a payment allowance, not an icon: it must not make a hero pass a sphere filter. "Non-[sphere]" is `exceptSphere`, never a list of the other spheres. "Printed" reads the printed icon only.
- **What cannot be canceled.** "'When revealed' effects cannot be canceled" is the verb `UncancelableWhenRevealed`, which leaves Shadow effects open to a cancel; "encounter card effects cannot be canceled" is the flag `encounterUncancelable`. Use the one the card prints.
- **A trigger the table must note.** A record that listens for `encounterDiscarded` hears nothing until a Setup sets the table flag `noteEncounterDiscards` (`NoteEncounterDiscards` as the stage Setup's top verb, 08035:setup:1; `ModifyStat` `target: "table"` inside a record that already runs in Setup, 131023:setup:1). A spec row that announces the event by hand hides the gap: play the discard from the deck.
- **An enemy that leaves play.** A `leftPlay` record with an enemy subject hears only an exit by `MoveEncounterCard`: a defeated or discarded enemy is announced only while it holds the flag `leavingAnnounced`, which a constant record of the listening card gives each enemy it counts (900204:constant:2, `families/encounter/leaving.ts`). Test the defeat, not only the effect move.
- **A limit on the card.** "Limit 1 per hero", "limit once per phase" and "until the end of the phase" each get a test that tries the second copy, the second use, and the next phase.
- **A general change.** A fix in a reader that many records share changes other cards: list them by code and read each printed line before the fix lands (`docs/agents/card-audit.md`, Fix and review).
- **A condition that reads the table again.** A surge, an "Otherwise" or an "If no ... this way" that tests the table after the step it depends on (no hero left to pick, no enemy left to return) can flip when that step changes the table: test the step's own result (`sourceIn` attached, `noneReturned`, `noneDiscarded`). A branch that tests the table the effect then changes (no active location, after a retreat clears it) is one `Choose` whose options carry `requires`: they are read once, before the effect (506076 to 506080).
- **New core state.** Test it at its boundaries, not only on the normal path: a phase's end, an Undo, a save and load.
- **A render sentence shared with other cards.** A sentence added to the render for one scenario's card (`scripts/data/effects/render`) is printed for every record that uses the same verb, flag or condition, and a timing or a condition it names can be false for them: run `pnpm effects render --checks` on the other cards that use it (`pnpm effects reach origin/main`) and read each against its printed line.
- **"Choose up to N".** One choice of up to N cards is one `Each` with `upTo`: every candidate is offered at once with Done, and each card chosen leaves the next ones on offer. A `Pick` followed by a `Choose` between "another" and "done" makes the player tap a row before the next card can be chosen (Narya, 11015:A:3; Hold the Line, 12140:A:1). Test the second card chosen right after the first, and Done after one.
- **The options of a choice.** Every new `Choose` or `Pick` gets words in `src/play/words` that name the number, the side and whose deck (`docs/design-system-table.md`, Choice tray).
- **Copied code.** A helper written again in a second family, a test file or a test helper: search for it first (`pnpm doc find`, grep the families and `test/harness`), and import it. `scripts/checks/copied-code.test.ts` fails on a function body of eight lines or more that two files share.
- **A caution or a choice that reads one seat.** A pick that spans seats, a threat or hit-point caution and an elimination each read every seat: test with the second player choosing and with a player out. A choice made for an eliminated seat is answered by `answeringSeat` (`src/rules/core/state.ts`).
- **A test that proves less than its title.** Write the title from the assertion; a test of a limit, a second use or a phase's end tries that case.
- **A step the last-move line or the log does not tell.** A new engine step (a capture, a claim, a track, a flip, a loss cause) gets its log line in the same change, and a line in the last move unless the table shows the fact once the intent is resolved (`docs/design-system-table.md`, Last move, Left to the table); the loss and the end screen name the cause.
- **The defender once the attack is over.** An `AfterAttack` step names the defending character `"other"`: `"defender"` reads the attack in progress, which has ended. Test the result (the damage healed), not that the step waits.
- **A flag nothing reads.** A flag a record holds or sets must be read: by engine code or by a `flag` condition on it in a record. `scripts/checks/flag-read.test.ts` fails on a flag a family declares that neither reads.
- **A loss that names the wrong card.** A `LoseGame` on a trigger words the loss "<the event's subject> left play". When the subject is not the card the rule is about (a destroyed character, an enemy), give it a `reason`. `scripts/checks/lose-reason.test.ts` fails on a record with another card as subject and no `reason`.
- **A caption that does not fit.** A dial's or seat mark's caption is cut at 667 x 375 when it is longer than `fitsCaption` allows (`src/play/chrome/top-bar-layout.ts`): give it a `short` and write the counts into its table test. `scripts/checks/caption-fit.test.ts` runs every playable scenario's dials and marks on its start tables and on each moment of its `screens.ts`; a caption that grows with a count no moment reaches is for the scenario's own table test.
- **A card attached faceup that reads its other side.** An attachment lies faceup, which shows side A: a Title or an objective that attaches and prints its text on side B (505021, 506071) ends its attach steps with `ShowSideB`. Test a side B record after the attach.
- **The active location with two seats.** In a game with an active location per player, a player card's "the active location" and "you" are its controller's; an encounter card's "each active location" needs every slot (`stagingArea: "any"`; Great Gate 505046, 505028). Test both seats, and the player cards that share the reader (Widfast 301002, The Burglar's Turn 22024).
- **A choice that can lose.** A row that can eliminate a player or lose the game has a "Tap again" caution from the first tap that can do it (`src/play/words/asks.ts`, `caution`).

## Not expressible yet: leave open, report

`src/effects/open-lines.ts` (`pnpm effects open`) is the one list of open lines; read it, not a count here. These are the
gaps known to the schema or the engine, with what each needs. When one closes, delete its entry.

- **21072:B:1 and 21072:B:2, not expressible (Sméagol's Gollum side).** "Immune to non-Gollum card effects. Gollum engages the
  first player" and "Forced: When Gollum is defeated, flip him to Sméagol and return him to his owner's control, exhausted."
  Side B is an enemy, but its stats appear in no source (`data/cards/ASitE.json` has the hero side only), and the engine has
  no flip that turns a hero into an enemy and back. The line stays open and its text shows as inactive. It needs the enemy
  side's data from a source or an override, then a hero-to-enemy `FlipCard`.

When you leave any other line open, report it with the mechanic it needs, and write records for the card's other lines.
