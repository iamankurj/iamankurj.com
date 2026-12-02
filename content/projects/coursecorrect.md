---
title: "CourseCorrect: AI Course Discovery, Built and Run Solo"
summary: "A live course-discovery product with hybrid search and an AI assistant over ~74k courses. I was the only engineer: I designed, built, deployed and run all of it, now on ~$13/month of GCP."
publishedAt: "2026-12-01"
order: 1
images:
  - "/images/projects/coursecorrect/cover-01-home.webp"
  - "/images/projects/coursecorrect/cover-02-search.webp"
  - "/images/projects/coursecorrect/cover-03-course-detail.webp"
  - "/images/projects/coursecorrect/responsive-dual-modes.webp"
link: "https://coursecorrect.fyi"
draft: false
---

[CourseCorrect](https://coursecorrect.fyi) helps learners choose between courses from Coursera, edX, Udemy and other
providers without comparing a dozen open tabs. It keeps its own catalogue of ~74,000 courses, scraped directly from the
providers and normalized with AI, with hybrid search, an AI assistant (Cora) that answers from the catalogue, and career
insights (roles, salary ranges, outlook) grounded in O\*NET and US Bureau of Labor Statistics data rather than the
model's guesses.

I co-founded it with Vimal Cherangattu (CEO), Dipti Nair (CMO) and Dhananjay More (CSO), and have owned and run it
through my own company since December 2026. As CTO I was the only engineer: I designed, built, deployed and operate the
whole platform, from the scrapers to the UI.

## Results

| | |
|---|---|
| **~$116 → ~$13 a month** | GCP bill. The database now runs on a free-tier VM. |
| **70 ms vs 98 ms** | Average warm search on that 1 GB VM vs the managed database it replaced (search at the time of the move). |
| **Bounded AI spend** | Every AI endpoint has a hard ceiling per request, per visitor and per day. |
| **900+ backend tests** | Running the real SQL (full-text, vectors, triggers, migrations) in an in-process Postgres. |
| **Open source** | Both apps public under MIT, with secrets, deploy values and business data kept out. |

## How it works

![CourseCorrect architecture: provider scraping jobs feed a raw HTML archive, then AI extraction and O*NET/BLS-grounded insights into Postgres on a private-network VM; a Next.js UI and Hono API on Cloud Run serve learners, with Firebase Auth and Vertex AI](/images/projects/coursecorrect/architecture-2026-12.webp)

Scraping and AI processing are separate jobs: one stores each provider page's raw HTML, the other turns it into
structured course data and insights with Gemini. Improving a prompt means re-running extraction, not re-scraping.
Everything lands in one Postgres database (full-text search, vectors and trigram matching) on a VM with no public IP,
with nightly backups, weekly snapshots and an automated patch window. A Hono API and a server-rendered Next.js frontend
run on Cloud Run.

## What I'd point an engineer to

**Cutting the bill by ~90% without slowing the product down.** The managed database was the biggest cost, so I
benchmarked the real queries on a restored copy of production across three machine sizes, cold and warm, with the
pass/fail bar written down before the results came in. The free-tier e2-micro matched or beat the managed instance once
warm. Half-precision embeddings halved the vector index (288 → 144 MB) without changing any of the top chat results
(60/60), which made 1 GB of RAM enough. The billing reports also surfaced a proxy without a timeout that was quietly
costing ~$60 a month.

**Bounded cost on public AI endpoints.** Anyone can call the chat API, so cost is part of the threat model. Inputs and
outputs are capped (Gemini's thinking budget included), daily limits apply per user, per network and in total, rate
limits ran in shadow mode before being enforced, and one setting switches chat off in an emergency.

**Search that finds things, with a bounded cost.** Keyword and semantic results are merged with reciprocal rank fusion,
typos are corrected against the catalogue's own vocabulary, and a weighted rating stops a single 5-star review from
beating thousands of 4.8s. The work per search is capped by design, however many courses match. Twenty recorded
decisions explain the choices, including staying on Postgres rather than adding a search engine
([decision record](https://github.com/coursecorrectfyi/backend-public/blob/main/docs/search-decisions.md)). It went
live in November 2026 on default settings. Next: tuning it with an evaluation harness I've built but not yet run, which
grades results with an LLM judge checked against my own blind ratings.

**Open-sourcing a production system.** I scrubbed the git history first and keep deploy values in a private ops repo
that holds secret names, never values. CI runs the build, tests and a secret scan over the full history. Releases go to
a revision with no traffic, get checked, then take traffic.

## How I work

I build with AI coding agents. I own the architecture, the decisions and the acceptance criteria; the agents write much
of the code, and every change has to be verifiable: tests against real SQL, measurements before decisions, staged
rollouts.

## Stack

Next.js 15, React 19, MUI · Hono, Node 24, Drizzle · Postgres 18 (pgvector, pg_trgm, full-text search) · Crawlee,
Playwright · Gemini 2.5 Flash, Vertex AI embeddings · Cloud Run, Cloud Storage, Secret Manager · Firebase Auth · GitHub
Actions, gitleaks

Code: [backend](https://github.com/coursecorrectfyi/backend-public) ·
[frontend](https://github.com/coursecorrectfyi/frontend-public)
