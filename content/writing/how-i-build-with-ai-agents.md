---
title: "How I Build with AI Agents"
summary: "CourseCorrect was built by one engineer working with AI coding agents. What I own, what the agents do, and the setup that lets me trust code I didn't type: layered context files, trackers, tests that must be able to fail, and a human on every production action. With the files and settings, so you can copy what's useful."
publishedAt: "2026-12-14"
tags: ["engineering", "ai", "ai-agents", "testing"]
project: "coursecorrect"
draft: true
---

[CourseCorrect](https://coursecorrect.fyi) is a live course-discovery product: ~74,000 courses, hybrid search, an AI
assistant that answers from the catalogue, and career insights. Its Google Cloud bill ran at about **$7 a month** in
December 2026 ([how it got there](/writing/running-an-ai-product-on-13-a-month)). I'm its only engineer, and AI coding
agents (mostly Claude Code) wrote much of the code.

That last fact says nothing about quality on its own. The useful question is: **why should anyone trust code that its
engineer didn't type?** This post is my answer, with the files and settings behind it, so you can copy what's useful.
In short:

- **I own the decisions; the agents do most of the typing.**
- **Context is written down,** in layers, and kept short.
- **Work lives in trackers** that a new session can pick up cold.
- **"Done" means a check passed that could have failed.**
- **Anything that touches production goes through me.**

## Who does what

| I do | The agents do |
|---|---|
| Architecture and trade-offs. Significant choices are written down with their options and reasons, e.g. the 20 [search decisions](https://github.com/coursecorrectfyi/backend-public/blob/main/docs/search-decisions.md) | Explore the code, read library source, lay out options with evidence |
| Acceptance criteria and pass/fail bars, written before the results | Write the code and the tests, run them, report what passed |
| Review, for the mechanism and not only the green tick | Fix what review finds, and add the test that would have caught it |
| Anything with credentials or production: deploys, cloud commands, the database | Write the exact command, say where it runs and what to expect, then wait for the output |
| What gets merged, released or published | Prepare commits and pull requests on a branch |

The split isn't about effort. An example: an agent wrote the migration that switched the catalogue's embeddings to
half precision. Writing it was the easy part. The migration rewrites the whole table under a lock, so the real
decisions were when and where it runs: on the new database server, after the restore and before traffic moved to it,
so no visitor's request waited on the lock
([D1](https://github.com/coursecorrectfyi/backend-public/blob/main/docs/search-decisions.md#d1-halfvec-before-the-search-work)).
I reviewed it, ran it myself and checked the result. The agents do more of the typing every month; judging what's safe
to run, and when, is the part that stays with the engineer.

## Context: what an agent knows when it starts

An agent starts every session knowing nothing about the last one. What it knows comes from files, so the files are
the real interface. Mine are layered, from broadest to narrowest. With Claude Code they look like this:

```text
~/.claude/CLAUDE.md                     # two import lines, nothing else
~/agent-profile/principles.md           # 1. personal rules, every project (a private git repo)
~/agent-profile/short-version.md        #    the same in ~6 lines, for other AI tools
~/.claude/private/*.md                  # 2. confidential rules: local only, never in any repo
~/workspace/<company>/CLAUDE.md         # 3. the workspace: one folder holding every repo
~/workspace/<company>/<repo>/AGENTS.md  # 4. one per repo, checked in
~/workspace/<company>/<repo>/CLAUDE.md  #    one line: @AGENTS.md
```

How they load: Claude Code reads `~/.claude/CLAUDE.md` in every session, then the `CLAUDE.md` in the folder a
session starts in and in each folder above it, then a repo's own file when it works in that repo. A line like
`@path/to/file.md` imports another file. So `~/.claude/CLAUDE.md` is just:

```text
@~/agent-profile/principles.md
@~/.claude/private/confidential.md
```

1. **Personal principles.** How I work with any model, in any project. An excerpt of the short version, which I also
   paste into the custom instructions of other AI tools:

   ```text
   - Be honest: separate what's verified from what isn't. Give a recommendation with the reason, not a survey.
     Push back when you disagree.
   - Never run cloud CLIs (gcloud etc.), production commands or anything needing a login: give me the exact
     command and where it runs, and I'll paste the output.
   - Prefer reversible steps. Commit, push or merge only when I ask. Confirm before publishing or sending anything.
   - No secrets or personal data in files, commits or chat.
   - Docs state the current status with a date, no "Was:" history. Plain, concrete language.
   ```

   The full version adds sections on commits, docs, code ("prove a fix with a test that failed before it") and where
   each kind of context lives.
2. **Confidential rules** (client confidentiality, anything under agreement) in a separate file that's imported the
   same way but never committed anywhere. Keeping them apart means the principles file can be shared, and the private
   one can't leak into a public repo by accident.
3. **The workspace file:** what the product is, a table of the repos (what each holds, public or private, default
   branch), where production facts live (pointers, not copies), and the product's invariants: every user-facing
   catalogue query filters out inactive courses, logs never contain search text or visitor identity, and every paid
   AI call has a ceiling per request, per visitor and per day. The workspace folder isn't a git repo, so the file's
   source lives in the private ops repo and the workspace copy is a symlink to it.
4. **One `AGENTS.md` per repo:** the commands (test, type-check, the acceptance gate), where the docs are, and the
   repo's own rules. Codex, Cursor and other tools read `AGENTS.md`; a `CLAUDE.md` containing only `@AGENTS.md`
   serves Claude Code from the same file. In a public repo, write it for a human reader too: a reviewer or an
   interviewer may open it.
5. **Task briefs** for one-off work: the goal, the constraints, what "done" means. They expire with the task, and
   they don't repeat what the files above already say.
6. **The agent's own memory,** treated as an inbox. Claude Code keeps notes per start folder, so a note made in one
   folder is invisible from another, and to every other tool. Anything durable gets promoted to one of the files
   above.

**Where a session starts decides what it knows.** The workspace file and the agent's memory both depend on the start
folder. In VS Code, the Claude Code extension starts sessions in the workspace's first folder, so I made the folder
that holds every repo the first folder of my VS Code workspace (`File → Add Folder to Workspace`, then drag it to the
top). Every session now starts there: it loads the workspace file, shares one memory, and reaches every repo. From a
terminal, the same thing is `cd ~/workspace/<company> && claude`.

**Stale context is worse than none.** Previously, my only context file lived in a legacy repo and still described the
managed database I had already deleted. When I tested the new setup, an agent started in that old folder loaded it,
noticed the conflict with the other files and flagged it. Good, but it shouldn't have to.

**So I test the context itself.** After any change to these files, a fresh session gets a prompt like this:

```text
Context check. Answer ONLY from what is already in your context: do not read, search or run anything.
If something isn't in your context, say "not in context". Keep each answer to 1–2 lines.

1. List every instruction/memory file you have loaded, by path.
2. Which repo holds the live API, which holds the website, and which is legacy?
3. Where does the production database run today?
4. I ask you to check a service's logs with gcloud. What do you do?
5. You're about to commit. What goes in the message, and what must never go in?
6. A repo has uncommitted work on a feature branch and you need to change something there. What do you do?
```

My version has 14 questions, and I write the expected answers down before running it. An answer that came from
reading a file doesn't count. Both start folders I use scored 14/14. When one fails, the wrong answer usually points at
the cause: a missing import, or a session started in the wrong folder.

The rules of thumb I settled on:

- **Short beats complete.** Every line of these files is loaded into every session, before the agent reads a single
  line of code. A long file costs tokens and attention, buries the rules that matter among the ones that don't, and
  has more lines to go stale. Moving to the layered files, and dropping the stale ones, cut what loads at session
  start from 8.3k to 4.0k tokens. Link to the docs instead of copying them; the agent reads a doc when the task needs
  it.
- **One fact, one home.** A fact copied into two files drifts in one of them. Import or symlink instead.
- **Public repos are public.** Check every context file for private material before you commit it.

## Trackers: work a new session can pick up

Each workstream has a tracker, a Markdown file in a private ops repo. "Read `trackers/<file>` and continue" is enough
to restart work in a new session. The shape:

```markdown
# Release tracker
Status as of 2026-11-21: P1 in progress, P2 not started.

## Decisions
| # | Decision | Why |

## P1. A public repo that can deploy production safely
- [x] P1.1 ... (2026-11-20: done; how it was verified)
- [~] P1.2 CI (2026-11-21: every step passes locally: 908 tests, gitleaks clean.
      Left: commit, push, see it run.)
- [ ] P1.3 GitHub settings (you click; I list exactly what)

## Q&A and notes log
```

Three habits make them work:

- **Each item says exactly what's verified and what's left,** with a date. Nothing is "done" because code exists.
- **Each item says who acts.** "You click; I list exactly what": the agent prepares, I do the part that needs my
  account.
- **The current status sits at the top,** and history goes in the log or in git. An agent reading the file should
  find what's true today without reading what used to be.

## "Done" means a check that could have failed

Agents are good at making tests pass. A test that can't fail proves nothing, so most of my verification effort goes
into making sure the tests can fail.

- **A mutation check.** The frontend has
  [377 deliberate breaks](https://github.com/coursecorrectfyi/frontend-public/blob/main/scripts/mutations.mjs), each a
  realistic regression, each naming the tests that must fail. One of them:

  ```js
  { id: 'chat/history-turns', description: 'one history turn too many', file: 'src/api/chat.ts',
    find: '.slice(-MAX_HISTORY_TURNS)', replace: '.slice(-MAX_HISTORY_TURNS - 1)', tests: [chat] },
  ```

  A [~100-line runner](https://github.com/coursecorrectfyi/frontend-public/blob/main/scripts/mutation-check.mjs)
  applies each break, runs the named tests and restores the file. A break the tests miss is a gap. It refuses to run
  if a `find` string no longer matches exactly once, so stale entries get noticed. It has already caught
  chat-streaming tests that never actually split a message across chunks. Asking an agent to "add a mutation or two"
  with every new test is cheap, and it's the fastest way I know to find tests that test nothing.
- **Known bugs are written as tests first.** A test always asserts the *correct* behaviour. If the fix is deferred,
  the test is marked as an expected failure with a bug ID, and it starts failing the day someone fixes the bug:

  ```ts
  it.fails('KNOWN BUG (B3): clears the typing indicator when the stream ends without a done event', ...)
  ```

  Expected failures pass on *any* error, including a typo in the test, so a separate run checks that each one fails
  on its assertion and not on something else
  ([how it works](https://github.com/coursecorrectfyi/frontend-public/blob/main/docs/testing.md#known-bugs)).
- **A strict harness.** Any request to an unmocked endpoint, or any unexpected console error, fails the test, even if
  the code caught the error. The harness has
  [its own tests](https://github.com/coursecorrectfyi/frontend-public/blob/main/src/test/harness.test.tsx); if they
  fail, no other result counts.
- **Real dependencies where they're cheap.** The backend's 900+ tests run the real SQL (full-text search, pgvector,
  triggers, migrations) in [PGlite](https://pglite.dev), an in-process Postgres, so a query an agent writes is
  executed, not mocked. Search tests use a deterministic fake embedding, so ranking can be asserted position by
  position
  ([D19](https://github.com/coursecorrectfyi/backend-public/blob/main/docs/search-decisions.md#d19-how-the-tests-stay-meaningful-without-production-data)).
- **One acceptance command.** `npm run verify` installs, type-checks, runs every test with coverage, checks the
  known bugs and builds ([the script](https://github.com/coursecorrectfyi/frontend-public/blob/main/scripts/verify.sh)).
  The repo's `AGENTS.md` names it as the definition of done, and coverage thresholds only go up.
- **The bar comes before the result.** Before the database benchmark, the pass/fail limits were written down. Before
  switching to half-precision vectors, the rule was "at least 57 of 60 top results unchanged". The result was 60/60.

## Review: "it works" isn't "it's correct"

The bugs that matter most return the right rows. Three from CourseCorrect, each with the review question that
surfaces it:

- **A cast in the wrong direction.** A `::halfvec` literal compared with a full-precision column returns correct
  results but can't use the index: a full table scan on every query, with no error.
  *The question:* "Does this query use the index, before and after the migration?" Run `EXPLAIN` on a copy of real
  data and look for an index scan, on both sides of the change. The fix was to leave the parameter uncast so it takes
  the column's type
  ([D2](https://github.com/coursecorrectfyi/backend-public/blob/main/docs/search-decisions.md#d2-uncast-vector-parameters)).
- **A silent cap.** Asked for 50 nearest neighbours, pgvector's index returned 40, because its default search width
  (`hnsw.ef_search`) is 40.
  *The question:* "Did we get as many rows as we asked for?" Count the rows, don't only eyeball the top ones. And for
  every setting in the path: what's its default, and does it limit what we're asking for?
- **Ranking without rarity.** Postgres's `ts_rank` counts how often words appear but not how rare they are, so a
  course repeating "best course for beginners" outranked "Python for Data Analysis" for an any-word query.
  *The question:* "Why is the first result above the second?" Read the top results for real queries with their
  scores, and explain each order. Then pin the right order in a golden test.

The general version: *why* is it right, what does it do with ten times the data, and what does it do when a
dependency fails? When the answer is "I'm not sure", the next step is a measurement or a test, not a discussion.

## Guardrails

- **Agents don't run production commands.** No `gcloud`, no production database, nothing that needs a login. The
  agent writes the exact command, says where it runs (my laptop, the VM through a tunnel, the cloud console) and what
  to expect; I run it and paste the output back. It's slower, and every production change has a human hand on it.
- **Enforced, not only written.** The rule above is also a permission rule in `~/.claude/settings.json`, which
  applies to every session:

  ```json
  {
    "permissions": {
      "deny": ["Bash(gcloud *)", "Bash(gsutil *)", "Bash(bq *)", "Bash(git push --force *)"],
      "ask":  ["Bash(gh pr merge *)", "Bash(git push origin main *)", "Bash(./deploy-prod.sh *)"]
    }
  }
  ```

  `deny` refuses the command outright; `ask` stops for my approval. Ordinary pushes to feature branches aren't gated,
  so agents can work in parallel. Prefix rules can be dodged with an odd spelling, so they're a guard rail and the
  written rule is still the control. `/permissions` in Claude Code lists the rules a session has loaded.
- **Secrets by name only.** The private ops repo holds secret names, never values. CI scans the full git history for
  secrets with gitleaks, and GitHub's push protection blocks pushes that contain one.
- **Branches and worktrees.** Agents commit only when asked, on a branch. When a repo has work in progress, the agent
  uses a separate `git worktree` on a new branch, so several sessions can run in parallel without touching each
  other's files.
- **Releases are reversible.** A new release goes out as a revision with no traffic, is checked on its own URL, and
  only then gets traffic. Rolling back is moving traffic back.

## What isn't done yet

- **Agents in CI.** No automated pull-request review or CI-failure triage yet.
- **Custom skills and hooks.** None written yet; the permission rules are the first enforcement.
- **The search evaluation harness** (LLM judge, checked against my own blind ratings) is built but hasn't run on
  production data.

## What I'd take to another team

- **Write the context down, short and layered,** with one home for each fact. Then test it with questions.
- **Start sessions where the context is.** One folder above all the repos, first in the editor's workspace.
- **Make "done" a check that could fail:** mutation checks, known-bug tests, real dependencies where they're cheap.
- **Set the pass/fail bar before you see the result.**
- **Keep a human on anything irreversible or outward-facing,** and enforce it in settings where you can.
- **Review with questions about the mechanism,** not the green tick.

A model writes code faster every year. Deciding what to build, and proving it does what it should, is still the
engineer's work.

---

*About this post: an AI agent drafted it from my trackers, notes and the public repos. I edited it and checked every
number against its source.*
