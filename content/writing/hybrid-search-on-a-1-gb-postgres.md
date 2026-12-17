---
title: "Hybrid Search on a 1 GB Postgres: the Design"
summary: "How CourseCorrect's search finds courses by meaning and by keyword, corrects typos and ranks ratings fairly, inside one Postgres on a free-tier VM, with the cost of every search bounded. Part 1: the design, before tuning."
publishedAt: "2026-12-14"
tags: ["engineering", "search", "postgres", "ai"]
project: "coursecorrect"
draft: true
---

[CourseCorrect](https://coursecorrect.fyi) helps people find courses in a catalogue of ~74,000, from Coursera, edX,
Udemy and others. Search is the product's front door. The first version worked well for short topic searches like
"python" or "project management", but people increasingly type questions, the way they'd ask a chatbot: "switch
careers into data analytics", "AI for product managers". For those, it returned fewer and weaker results than the
catalogue could offer.

So I rebuilt it as hybrid search (keyword and meaning), with typo correction and a fairer rating sort, inside the same
Postgres that runs on a free-tier VM with **1 GB of RAM**. This post covers the design: what needed to change, the
constraints, how a search works now, and what the sandbox taught me along the way. Part 2 will cover tuning it on
real data.

## What needed to change

The old search matched keywords only, and **every word had to match.** The query's embedding (a vector of its meaning)
was only used to re-rank the keyword matches, with a fixed blend of two scores on different scales (0.6 × text rank +
0.4 × vector similarity). That caused some serious problems:

- **The longer the question, the fewer the matches.** Every word except stop words ("to", "for") had to appear in a
  course's text, including words like "best" and "course". For "switch careers into data analytics", a course like
  "Becoming a Data Analyst" could only match if its description happened to use "switch" and "careers".
- **No typo tolerance.** A misspelt word only matched courses with the same misspelling.
- **The rating sort used the raw average.** A course rated 5.0 by one person ranked above one rated 4.8 by 20,000.
- **The cost grew with the number of matches.** Every keyword match got a vector distance, read from disk. A broad
  word like "python" meant thousands of extra reads. (The [first post](/writing/running-an-ai-product-on-13-a-month)
  covers how that showed up in the database benchmark.)

## Constraints

- **One database, 1 GB of RAM.** The catalogue table is 538 MB and its vector index 144 MB, after moving to
  half-precision vectors. There's no room for a second system with its own memory appetite.
- **Every search must cost a bounded amount of work**, whatever it matches. On a small VM, a query that ranks 30,000
  rows isn't slow once; it's slow for everyone searching at that moment.
- **Tests run the real SQL** on [PGlite](https://pglite.dev) (Postgres compiled to WebAssembly, with pgvector), so
  whatever I build has to run there too.
- **No production data in the sandbox** where it was built. Decisions that depend on real data are marked as such and
  have a measurement that will settle them.

## How a search works now

1. **Typo correction.** Query words that appear nowhere in the catalogue are replaced by the closest word that does
   (more on that below). The client gets the corrected text back, to show "Showing results for …".
2. **Keyword candidates.** Postgres full-text search over a GIN index, in two tiers: first resources matching **all**
   the words; only if that finds too few, resources matching **any** of them, ranked by how many words they match.
   Words that say nothing in a course catalogue ("course", "best", "online") are ignored unless the query has nothing
   else. Up to 100 candidates.
3. **Semantic candidates.** The query's embedding (cached per server instance) against an HNSW vector index: the
   nearest neighbours, up to 100, but only within a **distance floor**, so a nonsense query finds nothing instead of
   the 100 least-bad matches.
4. **Fusion.** The two lists are merged by **reciprocal rank fusion** (RRF): each resource scores Σ 1/(60 + rank)
   over the lists it appears in. RRF uses only ranks, so there's no need to calibrate a text score against a cosine
   distance. A course found by both sides rises; a course found by only one still appears.
5. **Sort and page.** Every sort (relevance, rating, newest, …) orders the same fused set of at most ~200 results, so
   switching the sort never empties the list. Paging uses a cursor that records the last position **and the ranking
   mode**.

Two rules keep it predictable when something fails:

- **If the embedding service is down, search falls back to keywords only,** and says so in the response. The cursor
  remembers that, so page 2 of a keyword-only search never calls the embedding service, and page 2 of a hybrid search
  never silently switches to a different ranking. Mixing modes is how the old search could skip or repeat results
  between pages.
- **A resource that has no embedding yet** (newly ingested, before the embedding job runs) counts its keyword rank for
  the semantic side too. Otherwise an exact title match would sink below anything both sides found.

## Bounded work per search

The work per search depends on the settings, not on how much of the catalogue matches:

| Step | Bound |
|---|---|
| Keyword tier (each) | ranks at most 3,000 matching rows (`scanCap`) |
| Keyword candidates | top 100 |
| Semantic candidates | top 100, at most 20,000 index entries visited for a rare filter |
| Results | ≤ ~200 (the two candidate lists, minus overlap), ~10 pages of 20 |
| Query words used | at most 8, so a pasted paragraph doesn't become a 30-word query |

The scan cap is the one with a trade-off. "data science" matches 24–32k resources; ranking all of them took 0.5–3
seconds in the earlier measurements, even on the managed database. With the cap, each tier ranks the first 3,000
matches the index returns. For a broad query that's an arbitrary subset, and the semantic side usually finds the
obvious courses anyway. Whether that subset hurts quality is a measurement for part 2: every search logs a
`scan_cap_hit` flag, and the evaluation has a set of broad queries.

The ~200-result cap has a visible consequence too: `sort=newest` shows the newest of the ~200 most relevant results,
not the newest of every course mentioning the words. Few people page ten times through a search, and a bounded set is
what makes every sort cheap without a separate index per sort.

## Typo correction from the catalogue's own words

Postgres full-text search matches whole words exactly: there's no "fuzzy" option. So typo correction works on a
**vocabulary table**: every word in the catalogue, with how many resources contain it, refreshed after each embedding
job. A query word that isn't in it is looked up by trigram similarity and edit distance (1 edit from 4 letters, 2 from
6), and the closest, most frequent word wins. This is the approach pg_trgm's own documentation suggests for spelling
suggestions.

Two findings shaped it:

- **Trigrams miss swapped letters.** `similarity('pyhton', 'python')` is 0.27, below pg_trgm's default threshold of
  0.3, and `phyton` scores 0.17. Missing or extra letters score 0.5–0.8. So the lookup also tries words with the same
  first letter and a similar length, checked by edit distance.
- **The English stemmer already absorbs some typos.** "kubernets" and "kubernetes" both stem to `kubernet`.

The trade-off is that a real word the catalogue lacks can be "corrected" to a close one it has. In the test catalogue,
"tableau" becomes "tables", and a test pins that down so it can't change unnoticed. Only words that appear nowhere in
the catalogue are touched, and those would have matched nothing anyway, so it's mostly tool or brand names the
catalogue doesn't cover. The response always says what it searched for instead.

## A fairer rating sort

Sorting by the raw average puts a single 5.0 on top. Sorting by `rating × log(count)` is mostly a popularity sort,
which "most reviewed" already covers. The new sort uses a **Bayesian average**:

> (n × rating + 50 × 4.5) / (n + 50)

Every course starts as if it had 50 ratings of 4.5, and its own ratings take over as they accumulate. A 5.0 from one
rating becomes 4.51; a 4.8 from 20,000 stays 4.80. It stays on the 0–5 scale, so it still means quality. The same
weighted rating breaks ties in relevance order. The prior of 4.5 and 50 is a starting value; part 2 sets it from the
catalogue's real distribution.

## What the sandbox taught me

Some of the most useful work was finding where Postgres doesn't behave the way you'd assume:

- **`ts_rank` has no notion of word rarity.** Postgres's text ranking counts occurrences; it doesn't know "beginners"
  is common and "python" isn't. In an any-word query, a course repeating "best course for beginners" outranked "Python
  for Data Analysis" (0.358 vs 0.314). So the any-word tier first ranks courses by how many of the query's words they
  contain, and words like "best" and "course" are left out of matching.
- **pgvector's `hnsw.ef_search` silently caps results.** Asked for 50 neighbours, the index returned 40, the default
  `ef_search`. The search raises it to at least the number of candidates it asks for.
- **A rare filter can starve an HNSW search.** The index finds the nearest neighbours first and filters after, so
  "SQL, edX, beginner" could come back nearly empty. pgvector 0.8's iterative scan keeps going until enough rows pass
  the filters, up to a limit.
- **A distance in the `SELECT` list is computed from the table row**, not taken from the index. With large vectors
  that's an extra read per row, which is one more reason the search uses half-precision vectors.
- **A query parameter's type matters.** A `::halfvec` literal compared with a `vector` column silently scans the
  whole table. Leaving the parameter uncast lets it take the column's type, so the same release worked before and
  after the migration to half precision, using the index either way.

Each of these is a test now. The behaviour is pinned down as **golden queries** over a 30-course test catalogue with
a fake embedding that knows a fixed list of concepts: natural-language questions, typos, decoys, every sort, filters,
paging across ranking modes. The known bugs of the old search were written first as tests expected to fail, and
turned into ordinary tests as each was fixed. The search was also run once through the production database driver
against a real Postgres, since PGlite's driver differs.

## Why not a search engine

Elasticsearch, OpenSearch, Meilisearch and Typesense would have given me some of this for free: BM25 ranking that
knows word rarity, top-k ranking straight from the index without a scan cap, and typo tolerance without a vocabulary
table to refresh. I stayed on Postgres because:

- **It fits.** One database on a 1 GB VM. Elasticsearch alone wants more memory than the whole machine has.
- **Nothing to keep in sync.** The catalogue and its search index are the same rows.
- **The tests run the real SQL.**
- **The catalogue is small.** At ~74k resources, bounded queries stay fast.

What would change my mind: if the evaluation shows broad queries or ranking quality held back by exactly those gaps,
or if the catalogue grows by an order of magnitude. Even then, a Postgres BM25 extension (ParadeDB's `pg_search`, or
RUM) is a possible step before a separate engine, now that the database is self-managed.

## How it will be measured

The new search has been live since 2026-11-24 on its default settings. It hasn't been tuned on production data yet,
and it hasn't been benchmarked on the VM. That's part 2.

"Is search better?" needs more than a few hand-picked queries. The evaluation harness for it is built, but hasn't run
on the real catalogue yet:

- **Golden queries** of different kinds: short topics, natural-language questions, typos, filters, broad queries and
  nonsense that should find nothing.
- **Pooled results.** Each query's results from several rankers (the old search, the new one, and two reference
  rankers) are pooled, so a new ranker isn't penalized for finding what the old one didn't.
- **An LLM judge** (Gemini 2.5 Flash by default) grades each (query, result) pair 0–3 against a written rubric, and the
  grades are stored, so later runs only judge new results. The first full run is estimated at a few dollars.
- **Calibration against me.** A blind sample of 60 pairs that I grade myself without seeing the judge's grades, to
  check the judge agrees with a human before trusting it. Published work on LLM relevance judges finds they rank
  *systems* in nearly the same order as human judges, which is what this needs; the calibration is the guard against
  their known leniency.
- **Metrics:** nDCG@10, the zero-result rate, typo overlap with the intended query, results outside the filters, and
  request times cold and warm.

In production, each search writes one log line with counts only: ranking mode, whether the embedding was cached, the
number of results, whether a typo was corrected, which keyword tier ran, `scan_cap_hit` and duration. **Never the
query text**, because people type personal details into search boxes. That's enough to track the zero-result rate and
latency without knowing what anyone searched for.

## A quick live check

Until the evaluation runs, here's what anyone can reproduce on [coursecorrect.fyi](https://coursecorrect.fyi) today
(checked 2026-12-16, top results):

| Query | Top results now |
|---|---|
| switch careers into data analytics | "Becoming a Data Analyst", data analytics certificates and programmes |
| AI for product managers | "Generative AI for Product Managers Specialization", "AI Product Management: The Complete Handbook" |
| prompt engineering for beginners | "ChatGPT Prompt Engineering for Beginners", "A Beginner's Guide to Prompt Engineering with ChatGPT" |
| phtyon / machin learning / kubernets | corrected to python / machine learning / kubernetes, with matching courses |
| qwxzv blorp | nothing, as intended |
| python, sorted by rating | 4.9 from ~97,000 ratings first, then 4.8s with thousands of ratings each |

And one weak spot: **"pyhton basics" isn't corrected**, because two courses in the catalogue misspell "python" that
way, so it counts as a real word. The results are a mix: two Python introductions, but also "Docker Basics" and
Visual Basic courses, matched on "basics". The fix is on the backlog: treat a word as a typo when it's rare and a far
more common word is within the allowed edits ("pyhton" is in 2 resources, "python" in over 5,600).

## Next: part 2, after tuning

Part 2 will have the numbers this post doesn't: the old search against the new one on the same queries, the judge's
agreement with my own grades, which settings changed and why (the distance floor, generic words, the rating prior, the
scan cap), and latency on the 1 GB VM, cold and warm.

The code and the full decision record (20 decisions, with the options considered for each) are public:
[how a search works](https://github.com/coursecorrectfyi/backend-public/blob/main/docs/search.md),
[the decisions](https://github.com/coursecorrectfyi/backend-public/blob/main/docs/search-decisions.md),
[the settings](https://github.com/coursecorrectfyi/backend-public/blob/main/src/search/config.ts),
[the evaluation harness](https://github.com/coursecorrectfyi/backend-public/blob/main/eval/search/README.md) and
[the golden tests](https://github.com/coursecorrectfyi/backend-public/blob/main/test/api/search-golden.test.ts).
