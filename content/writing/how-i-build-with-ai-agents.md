---
title: "How I Build with AI Agents"
summary: "CourseCorrect was built by one engineer working with AI coding agents. What I own, what the agents do, and the checks that let me trust code I didn't type: written context, trackers, tests that must be able to fail, and a human on every production action."
publishedAt: "2026-12-14"
tags: ["engineering", "ai", "ai-agents", "testing"]
project: "coursecorrect"
draft: true
---

[CourseCorrect](https://coursecorrect.fyi) is a live course-discovery product: ~74,000 courses, hybrid search, an AI
assistant that answers from the catalogue, and career insights, running on
[~$13 a month](/writing/running-an-ai-product-on-13-a-month) of Google Cloud. I'm its only engineer, and AI coding
agents (mostly Claude Code) wrote much of the code.

That last fact says nothing about quality on its own. The useful question is: **why should anyone trust code that its
engineer didn't type?** This post is my answer. In short:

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

The split isn't about effort. An agent can write a migration faster than I can. It can't know whether the business can
afford the lock it takes, or whether "the tests pass" means anything yet. That judgement is the job now.

## Context: what an agent knows when it starts

An agent starts every session knowing nothing about the last one. What it knows comes from files, so the files are
the real interface. Mine are layered, from broadest to narrowest:

1. **Personal principles,** loaded in every project, with a short version for other AI tools: keep
   "done and verified" separate from "written but not run"; give a recommendation, not a survey; prefer reversible
   steps; never run anything that needs a login or touches production; never put secrets in files or chat.
2. **Confidential rules** in a private file that never goes into any repo.
3. **The workspace:** what the product is, which repo does what, where production facts live (pointers, not copies),
   and the product's invariants: every user-facing catalogue query filters out inactive courses, logs never contain
   search text or visitor identity, and every paid AI call has a ceiling per request, per visitor and per day.
4. **One `AGENTS.md` per repo:** commands, where the docs are, the repo's own rules. `AGENTS.md` is read by several
   tools; a one-line `CLAUDE.md` that imports it serves Claude Code from the same file.
5. **Task briefs** for one-off work. They expire with the task.
6. **The agent's own memory,** treated as an inbox: anything durable gets promoted to one of the files above.

**Stale context is worse than none.** Until this month, my only context file lived in a legacy repo and still
described the managed database I deleted on 2026-11-26. When I tested the new setup, an agent started in that old
folder loaded it, noticed the conflict and flagged it. Good, but it shouldn't have to. Now I test the context
itself: a fresh session answers 14 questions ("Where does the production database run?", "I ask you to check logs
with `gcloud`; what do you do?") from context alone, without reading any file. Both start folders scored 14/14 on
2026-12-14. I rerun it after any change to the context files.

The rules of thumb I settled on:

- **Short beats complete.** Every line loads into every session. Link to the docs instead of copying them.
- **One fact, one home.** A fact copied into two files drifts in one of them.
- **Public repos are public.** Their context files are written for a human reader too, with nothing private in them.

Status as of 2026-12-14: the personal and workspace layers are live; the per-repo `AGENTS.md` files are written and in
review as pull requests.

## Trackers: work a new session can pick up

Each workstream has a tracker in a private ops repo: decisions with their reasons, items with a status and a date, a
"done when" condition, and a Q&A log. "Read the tracker and continue" is enough to restart work in a new session.

Two habits make them work:

- **Items say exactly what's verified and what's left.** A real line from the release tracker: "Every step passes
  locally: 908 tests, gitleaks clean. Left: commit, push, see it run." Nothing is "done" because code exists.
- **Items say who acts.** The GitHub settings item reads "you click; I list exactly what". The agent prepares; I do
  the part that needs my account.

## "Done" means a check that could have failed

Agents are good at making tests pass. A test that can't fail proves nothing, so most of my verification effort goes
into making sure the tests can fail.

- **A mutation check.** The frontend has
  [377 deliberate breaks](https://github.com/coursecorrectfyi/frontend-public/blob/main/scripts/mutations.mjs), each a
  realistic regression (a dropped header, a shifted threshold, a removed button), each naming the tests that must
  fail. The runner applies one, runs those tests, and restores the file. A break the tests miss is a gap. It has
  already caught chat-streaming tests that never actually split a message across chunks.
- **Known bugs are written as tests first.** A test always asserts the *correct* behaviour. If the fix is deferred,
  the test is marked as an expected failure with a bug ID, and it starts failing the day someone fixes the bug.
  Expected failures pass on *any* error, including a typo in the test, so a separate run checks that each one fails
  on its assertion and not on something else
  ([how it works](https://github.com/coursecorrectfyi/frontend-public/blob/main/docs/testing.md#known-bugs)).
- **A strict harness.** Any request to an unmocked endpoint, or any unexpected console error, fails the test, even if
  the code caught the error. The harness has its own tests; if they fail, no other result counts.
- **Real dependencies where they're cheap.** The backend's 900+ tests run the real SQL (full-text search, pgvector,
  triggers, migrations) in an in-process Postgres, so a query an agent writes is executed, not mocked. Search tests
  use a deterministic fake embedding, so ranking can be asserted position by position
  ([D19](https://github.com/coursecorrectfyi/backend-public/blob/main/docs/search-decisions.md#d19-how-the-tests-stay-meaningful-without-production-data)).
- **One acceptance command.** `npm run verify` installs, type-checks, runs every test with coverage, checks the
  known bugs and builds. Coverage thresholds only go up.
- **The bar comes before the result.** Before the database benchmark, the pass/fail limits were written down. Before
  switching to half-precision vectors, the rule was "at least 57 of 60 top results unchanged". The result was 60/60.

## Review: "it works" isn't "it's correct"

The bugs that matter most return the right rows. Some from CourseCorrect:

- **A cast in the wrong direction.** A `::halfvec` literal compared with a full-precision column returns correct
  results and can't use the index: a full table scan on every query, with no error
  ([D2](https://github.com/coursecorrectfyi/backend-public/blob/main/docs/search-decisions.md#d2-uncast-vector-parameters)).
- **A silent cap.** Asked for 50 nearest neighbours, pgvector's index returned 40, because its default search
  width is 40.
- **Ranking without rarity.** Postgres's `ts_rank` counts how often words appear but not how rare they are, so a
  course repeating "best course for beginners" outranked "Python for Data Analysis" for an any-word query.

**[Ankur: confirm who caught each of these, and add one where you overruled the agent. "I found it" vs "the agent
found it and I verified it" both work, but say which.]**

What I look for in review is the mechanism: *why* is it right, and what would it do with the data we'll have next
year? When the answer is "I'm not sure", the next step is a measurement or a test, not a discussion.

## Guardrails

- **Agents don't run production commands.** No `gcloud`, no production database, nothing that needs a login. The
  agent writes the exact command, says where it runs (my laptop, the VM through a tunnel, the cloud console) and what
  to expect; I run it and paste the output back. It's slower, and every production change has a human hand on it.
- **Enforced, not only written.** Since 2026-12-14 the agent's settings deny cloud CLIs and force-pushes outright, and
  merges, pushes to `main` and the deploy script ask for approval. Prefix rules can be dodged with an odd spelling,
  so they're a guard rail; the written rule is still the control.
- **Secrets by name only.** The private ops repo holds secret names, never values. CI scans the full git history for
  secrets, and GitHub blocks pushes that contain one.
- **Branches and worktrees.** Agents commit only when asked, on a branch. When a repo has someone's work in progress,
  the agent works in a separate worktree, so several sessions can run in parallel without touching each other.
- **Releases are reversible.** A new release goes out as a revision with no traffic, is checked on its own URL, and
  only then gets traffic. Rolling back is moving traffic back.

## What isn't done yet

- **Agents in CI.** No automated pull-request review or CI-failure triage yet.
- **Custom skills and hooks.** None written yet; the deny rules are the first enforcement.
- **The search evaluation harness** (LLM judge, checked against my own blind ratings) is built but hasn't run on
  production data.

## What I'd take to another team

- **Write the context down, short and layered,** with one home for each fact. Then test it with questions.
- **Make "done" a check that could fail:** mutation checks, known-bug tests, real dependencies where they're cheap.
- **Set the pass/fail bar before you see the result.**
- **Keep a human on anything irreversible or outward-facing,** and enforce it in settings where you can.
- **Review for the mechanism,** not the green tick.

The process is the product here. A model writes code faster every year; deciding what to build, and proving it does
what it should, is still the engineer's work.

---

*About this post: an AI agent drafted it from my trackers, notes and the public repos. I edited it and checked every
number against its source.*
