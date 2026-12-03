---
title: "Running an AI Product on ~$13 a Month"
summary: "How I took CourseCorrect's GCP bill from ~$116 to ~$13 a month: reading the bill by SKU, benchmarking Postgres onto a free-tier VM, and putting a hard ceiling on what every AI request can cost."
publishedAt: "2026-12-02"
tags: ["engineering", "cost", "postgres", "gcp", "ai"]
project: "coursecorrect"
draft: false
---

[CourseCorrect](https://coursecorrect.fyi) is a course-discovery product: a catalogue of ~74,000 courses with hybrid
search, an AI assistant that answers from the catalogue, and AI-generated career insights. I'm its only engineer. In
November 2026 its Google Cloud bill went from an average of **~$116 a month** to **~$13**, with no feature removed, and
the database that replaced the managed one ran our search queries faster in benchmarks.

A small AI product's bill has two halves, and both need a ceiling:

1. **What it costs to exist:** databases, servers, storage, networking. This is where the $103 came from.
2. **What each request costs:** every chat question is a paid model call. Traffic is low today, so this half is small,
   but without limits it's the half that can grow without warning.

This post covers both, with the numbers.

## Read the bill before changing anything

The first step was the billing report grouped by **SKU** (the individual billable item, e.g. "Cloud SQL: vCPU in
us-central1") over Aug–Nov 2026: $397.58 over ~103 days, about $116 a month. Grouping by service hides the cause;
grouping by SKU, with a daily chart, shows each change as a step on the date it happened.

Two things stood out:

- **The managed database was the biggest line.** Cloud SQL, sized larger than a catalogue of this size needs.
- **The frontend's compute had stepped up in mid-October and stayed there.** The service metrics showed billable
  instance time jumping from ~0 to about one instance busy around the clock, with p95 latency at ~5 minutes, which was
  the request timeout.

The second one turned out to be the blog. The frontend proxied `/blog` to a WordPress host. After a setting changed on
that host, the proxy's connections stopped completing, and every request to `/blog`, from visitors and crawlers alike,
held an instance until Cloud Run's 5-minute timeout. That was **~$55–65 a month** of compute doing nothing, and the
blog was down for real visitors too. A 30-second timeout and a cap of 3 instances contained it the same day.

Lesson one: **a proxy without a timeout turns someone else's outage into your bill.**

## The database: measure first, then move

Shrinking Cloud SQL to its smallest shared-core tier saved ~$43 a month straight away. The bigger question was whether
the database needed to be managed at all. Google's free tier includes one **e2-micro** VM: 2 shared vCPUs and **1 GB of
RAM**. The catalogue table alone was 833 MB, with a 288 MB vector index. Would search and chat be fast enough on it?

Rather than guess, I benchmarked it.

**Method.**
- Restored a copy of production (user data excluded) onto a test VM, resized it between machine types, and ran the
  same SQL the API runs, with `EXPLAIN (ANALYZE, BUFFERS)`: today's search, the chat retrieval query, and an
  approximation of the planned new search. 10 search terms × 3 passes each.
- Measured **warm** (data in memory) and **cold** (Postgres restarted and the OS cache dropped), because on 1 GB of RAM
  the cold case is the real risk.
- **Wrote the pass/fail bar down before the results came in,** so I couldn't move it afterwards: warm search under
  ~300 ms worst case, chat retrieval under ~50 ms, cold first pass under ~2 s, no out-of-memory kills.

The session cost under $0.20.

**Results** (execution time in ms, average / worst):

| Target | Search, warm | Search, cold | Chat retrieval, warm |
|---|---|---|---|
| Cloud SQL (managed, shared core) | 98 / 317 | 227 / 421 | 2.4 / 3.6 |
| e2-small VM (2 GB) | 49 / 84 | 57 / 106 | 2.5 / 3.6 |
| e2-micro VM (1 GB), full-precision vectors | 71 / 142 | 773 / 1,773 | 1.8 / 3.1 |
| e2-micro VM (1 GB), half-precision vectors | 70 / 145 | 373 / 813 | 1.9 / 2.8 |

Once warm, the free VM was **as fast as or faster than the managed database**. Its weak spot was a cold cache: with
full-precision vectors it passed the bar, but only just (1.77 s against a 2 s limit), with no room for the catalogue
to grow.

**Half-precision vectors fixed that.** pgvector's `halfvec` stores each 768-dimension embedding in 1.5 KB instead of
3 KB. The table went from 833 to 538 MB, the vector index from 288 to 144 MB, and cold search got about twice as fast.
Lower precision could have changed which courses the assistant retrieves, so I checked: for 10 sample query vectors,
**all 60 of the top-6 results were identical** before and after.

The benchmark also turned up two things that matter more than the hosting choice:

- **The old search read a full embedding from disk for every keyword match.** It found matches with the full-text
  index, then computed a vector distance for each one, and each 3 KB embedding lived in Postgres's overflow storage
  (TOAST). Broad terms like "python" meant thousands of extra page reads. This shaped the search redesign: rank a
  capped set of candidates from each index instead.
- **pgvector's `hnsw.ef_search` silently caps results.** Asked for 50 nearest neighbours, the index returned 40,
  because the default `ef_search` is 40. No error, just fewer rows.

**Caveats I'd want a reader to know:** one session, 10 terms; the e2-micro bursts above its 0.25 vCPU baseline, and
these runs used that burst allowance, which is realistic for low, spiky traffic but not for a sustained crawl. The
fallback, an e2-small (~$13 a month on its own), is one resize away.

Decision on 2026-11-16: **self-managed Postgres 18 with pgvector on the free-tier e2-micro**, half-precision vectors.
Production moved on 2026-11-19.

## Running Postgres yourself, cheaply and safely

A managed database's price includes work you now own. On a 1 GB VM, that work has to be cheap too:

- **No public IP.** The API reaches the database over Google's private network; I reach it through an
  identity-aware tunnel (IAP). Postgres accepts only the app user, only over TLS, only from the private subnet and
  the tunnel's range.
- **Nightly backups** to Cloud Storage, kept 14 days, plus **weekly disk snapshots**. A restore was tested before
  the old database was deleted, and the restore check is a runbook, not a memory.
- **Patching without a permanent NAT.** A VM with no public IP needs a NAT gateway to download updates, and a NAT
  costs ~$8 a month even when idle, more than half of the final bill. Instead, a weekly job opens a NAT, installs
  security updates, and deletes the NAT again: about 2 minutes a week, a few cents a month. A runbook check catches a
  window that failed to close.
- **Sized for 1 GB.** Postgres memory settings come from the benchmark; `max_connections` is 40 because the API runs at
  most 3 instances with 10 connections each, leaving room for backups and maintenance.
- **A locale that can't break indexes.** The database uses Postgres's built-in `C.UTF-8` collation, so an OS upgrade
  can't silently invalidate text indexes.

## Cost traps

Some savings only appeared on the bill after a second step:

- **A stopped Cloud SQL instance still bills** for its storage and its reserved IP. Only deleting it stops that
  (~$23 a month here).
- **Disabled secret versions are still billed.** Only destroyed ones stop.
- **Moving objects to a colder storage class has a one-off fee per object** (~$1.40 for ~50,000 files). Worth it, but
  not free.
- **An idle NAT gateway is ~$8 a month.**

## The bill, step by step

| When | GCP run rate per month |
|---|---|
| Aug–Nov 2026 average | ~$116 |
| After the timeout fix and a smaller Cloud SQL | ~$60 |
| Database on the VM, old one deleted | ~$21 |
| Weekly patch window instead of a permanent NAT | **~$13** |

What's left: Cloud Run compute and egress (~$8, mostly homepage video and bots), the database VM's disk (~$3; the VM
itself is free), and small items like backups, Vertex AI and secrets. Bot blocking, cache headers and a lighter
homepage video (or dropping it: a background video suits a marketing page more than an app) should take it to
~$8–10.

## The other half: what one request can cost

Anyone can call the chat endpoint, so its cost is part of the threat model, not just the budget. Without limits, a
single chat request could carry a pasted megabyte of "conversation": around **a million input tokens, ~$0.30 at list
price**, repeatable as fast as a script can send it. The design rule is simple: **every paid call has a ceiling per
request, per visitor and per day.**

Per request:
- **Body size limits** before parsing: 16 KB for most routes, 512 KB for chat.
- **Chat input caps:** a question up to 4,000 characters (enough to paste a job description), the newest 20 turns of
  history, at most ~36,000 characters of conversation in total.
- **Output and thinking budget:** Gemini 2.5 Flash "thinks" by default, and thinking tokens are billed as output. The
  thinking budget is 1,024 tokens plus 4,096 for the answer, sized from Cora's longest realistic answer (a 10-course
  comparison is ~2,600 tokens). That caps a question's output at about 1.3 cents at list price.
- **A 2-minute timeout**, and generation stops as soon as the client disconnects.

Per visitor and per day:
- **Daily question limits** per signed-in user, per anonymous session, per network (IP addresses stored only as a
  daily keyed hash), and a global anonymous total. A rotating session ID doesn't get around the per-network or global
  limits.
- **Per-minute rate limits** on every route (token buckets per client and route group), enforced. There's also a
  **shadow mode** that logs who would have been refused without refusing anyone: a quick way to loosen the limits if
  they ever start refusing real users, while still seeing how often they'd trigger.
- **A trusted relay for server rendering.** The frontend's server calls the API on visitors' behalf, so without help
  every server-rendered request would look like one very busy visitor. The server names the visitor with a shared
  secret (two can be valid at once, so it can be rotated without downtime), and only then does the API trust the
  forwarded address.

And when something goes wrong anyway:
- **`CHAT_MODE`** switches chat to signed-in users only, or off, with one setting. Refused questions are turned away
  before any paid work.
- **Every release is a new revision**, so rolling back is moving traffic back to the previous one. For risky
  changes, a new revision can be deployed with no traffic, checked on its own URL, then switched over.

Some of this is unusual for a product this size. It's there because AI features don't fail like ordinary endpoints: a
bug or a bad actor doesn't slow the site down, it sends an invoice.

## What I'd take to another project

- **Group the bill by SKU, with a daily chart,** before deciding anything. Changes show up as steps on a date.
- **Benchmark with your real queries on a copy of your real data, and set the pass/fail bar first.**
- **Check the free tier seriously.** A 1 GB VM ran our search over a 74k-course catalogue faster than the managed
  instance it replaced, once its data fit in memory.
- **Put timeouts on everything that waits on someone else.**
- **Give every paid AI call a ceiling** per request, per visitor and per day, and keep a switch to turn it off.

The code is public: the
[chat input limits](https://github.com/coursecorrectfyi/backend-public/blob/main/src/api/chat-input.ts),
[output budget](https://github.com/coursecorrectfyi/backend-public/blob/main/src/api/chat-generation.ts),
[rate limiter](https://github.com/coursecorrectfyi/backend-public/blob/main/src/lib/rate-limit.ts), the
[half-precision migration](https://github.com/coursecorrectfyi/backend-public/blob/main/migrations/0007_halfvec_embeddings.sql)
and the
[deployment guide](https://github.com/coursecorrectfyi/backend-public/blob/main/docs/deployment-gcp.md#6-client-ip-and-abuse-limits)
covering the limits, the relay and the emergency switches.
