# Issue standards

Every agent that works on a GitHub issue follows these, in this order (user instruction, 2026-11-21). A reviewer reports a breach as a finding. A task that only touches an issue on the side (it fixes one while doing other work) follows Finish.

## The short request

"Deal with this issue: <link>" asks for the whole of this procedure, with no other instruction (user instruction, 2026-12-09). The agent does each step without asking the user: it picks the issue up, labels it, posts the triage comment, checks that the report is a real fault (it reproduces it, and reads the rulings and the sources), and then:

- When it is a fault: fixes it with a test, posts the cause comment with its Sources list, runs the reviewer on the diff, opens the pull request and posts its comment (Finish).
- When it is not a fault (the game follows the card or the rule): posts a comment that says so, with its Sources list, and opens no pull request.
- When the report does not say enough: posts the comment Triage comment asks for, and tells the user.

The report to the user follows Finish. Other wordings of the same request ("triage this issue, fix it if valid") ask for the same.

## Pick it up

- Read the issue, its comments and the open pull requests. When an open pull request already works on the issue, continue on that branch and its pull request; do not start a second one.
- Check that `main` does not already settle it: the reporter plays a released build. Search the closed issues, the merged pull requests and `git log origin/main` since the last release tag for the card, the scenario or the screen (`gh api -X GET search/issues -f q='repo:<owner>/<repo> <words>'`). When a change on `main` already settles it, comment which change and that the next release carries it, and open no branch (user instruction, 2026-12-09).
- Read the attachments while they last. A Discord attachment link expires after about a day (`docs/discord-issues.md`, Issue updates). When a link no longer opens, work from the text and say so in the triage comment.
- One issue is one branch and one pull request. Issues with one cause share a branch, and its description names each of them.

## Label it first

- Label the issue before any branch, edit or test run. Use only the repository's existing labels, never a new one: `bug` for behaviour that is wrong (a crash, a save, a layout, a control), `rules` for a rule or a card the engine plays wrong, `enhancement` for something new, and `accessibility`, alone or beside another, for a barrier to a screen reader, a text size, contrast or motion settings. These are the labels the issue templates use (`.github/ISSUE_TEMPLATE`).
- The Discord bot files an issue with the label the reporter chose (`docs/discord-issues.md`, What it does). Check it against the report, and change it when it is wrong.
- Do not change the issue's title or text, assign it, or delete the hidden `<!-- discord issue:… -->` line at the end of its body.

## Triage comment

- Right after the label, comment with what the report is (the screen or the rule, and the kind of fault), the cause when it is already clear, else what will be checked, the sources read so far and those still to read (Sources of the decision), and the work branch, named for the task (`.claude/rules/agent-standards.md`).
- When the report does not say enough to find the fault and the code does not settle it, the comment says what is missing, and the agent tells the user. It does not guess a fix. A rules reading that `data/` does not settle is an open point (`.claude/rules/authority.md`, Open points), not a question for the reporter.

## Find the cause

- Reproduce the fault before the fix: `pnpm browser shot` or `pnpm browser run` for a screen, `pnpm game show` for a rule or a card, or a test that fails. When the web build cannot show it (a phone-only fault), find the cause in the code and say in the comment and the pull request that no phone checked it.
- For a rule or a card, read the designer rulings that name each card the fix touches before the cause comment: `pnpm effects render <codes> --rulings`, or `pnpm data query "select id, date, text from rulings where code = '<code>'"`. Read each item whole, question and answer: the reading is what the full answer says, not its first sentence. The cause comment cites the item, or says that no ruling names the card. An item the fix reads gets its row in the rulings ledger (`docs/agents/card-audit.md`, Rulings ledger). A ruling that names no card is found by its words (`where text like '%<words>%'`); the text is a cache, so run `pnpm data sync rulings` when the query warns that it has none.
- The fix comes with a test that fails without it, where a test can hold it (`.github/PULL_REQUEST_TEMPLATE.md`, Checks).
- List the other cases the cause reaches before the fix: the cards and rules that go through the same code (the other contracts, not only the one reported), and the screens that show the result. Fix each one that has the same fault, and test at least one case beside the reported one (user instruction, 2026-12-09).
- A fix that can change how a saved game replays bumps `ENGINE_VERSION` with a note for players (`docs/architecture.md`, Engine; `.claude/agents/implementer.md`, Changes).

## Sources of the decision

Every decision on an issue names the sources it rests on: that it is a fault or not, the reading taken, the fix (user instruction, 2026-12-09).

- Find them before the cause comment. Read `data/` first: the printed line (`143071:B:1`), the rule ids (`pnpm data query`), the rulings (Find the cause). When `data/` does not settle the point, research it online in the order `.claude/rules/authority.md` (Open points) gives. Open and read each page; a search result is not a source.
- The cause comment ends with a Sources list. Each entry has the source's name, its link and the words that support the decision, quoted short. A card line or a rule id in `data/` links its public copy (the card's Hall of Beorn page, the rules PDF in `data/sources.json`). Write each URL as `<https://…>`, so Discord shows no preview card.
- The list says which source settles the point. When none does, it says so, names what was searched with no result, and calls the reading an agent recommendation.
- The same sources go in the pull request (Rules and sources) and, for a reading, in the scenario's file with its `researched` or `recommended` mark.

## Progress comments

- Comment when the cause is found (the cause in a sentence or two, and the fix) and when the pull request is open (`.claude/rules/agent-standards.md`). Do not comment for each commit or test run, and do not paste command output.
- The Discord bot posts a comment's first 600 characters in the reporter's thread (`docs/discord-issues.md`, Issue updates). Write each comment for the reporter: ASD-STE100, the result first, code names in backticks only where they help.
- End every issue comment with this footer, in plain text with no link, even when the session's instructions give one with a link (user instruction, 2026-11-21): the Discord bot quotes the comment, and Discord shows a preview card for a link.

  ```

  ---
  _Generated by Claude Code_
  ```
- When the work stops before a pull request (blocked, or no fault found), comment on what is still open and why.

## Finish

- The commit and the pull request name the issue as `Settles #<n>` when the branch finishes it and `Refs #<n>` when it does only part, each on its own line under What and why, never after a GitHub closing keyword (`Closes`, `Fixes`, `Resolves`); `pnpm commit:check` refuses those. The issue stays open at the merge: the release that ships it comments on it and closes a `Settles` issue (user instruction, 2026-11-20; `docs/releasing.md`, Issue comments). Do not close it by hand.
- Before the pull request opens, look through the open issues for others the work settles or refers to, and treat each as above: its labels, a `Settles` or `Refs` line, and a comment with a link to the pull request and one line on what it changes. A task with no related issue says so in its report and adds no issue line (user instruction, 2026-11-19).
- After the pull request opens, the agent subscribes to it and watches it until it merges or closes (user instruction, 2026-12-13). On a failed check, it reads the failed job's log, fixes the cause on the branch and pushes. It never skips or disables a test to make a check pass. When `main` moved and the pull request has a conflict, it merges `origin/main` into the branch, resolves the conflict, runs the checks the conflict touched and pushes; it never rebases or force-pushes. It tells the user of each fix, and stops and asks when a conflict changes what the fix does.
- The report to the user names the issue, the label, the comments posted, the sources of the decision, the pull request and the checks, and says what no check could show.
