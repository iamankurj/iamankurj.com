import { projectPath } from "@/resources/projects";

export type ExperienceTextSegment = {
  text: string;
  strong?: boolean;
};

export type ExperienceLine = {
  segments: ExperienceTextSegment[];
  subItems?: ExperienceLine[];
};

export type WorkTimelineState = "default" | "active";

export type WorkExperienceLink = {
  label: string;
  href: string;
  /** Opens in a new tab when true (live products, external sites). */
  external?: boolean;
};

export type WorkExperience = {
  company: string;
  role: string;
  startDate: string;
  endDate: string;
  roleFocus: string;
  tags: string[];
  /** Timeline marker state; omit or use `"default"` for past roles. */
  state?: WorkTimelineState;
  /** Optional product / case-study links shown under role focus. */
  links?: WorkExperienceLink[];
  achievements: ExperienceLine[];
};

export type TestimonialAuthor = {
  name?: string;
  linkedInHref?: string;
};

export type TestimonialItem = {
  quote: string;
  author?: TestimonialAuthor;
};

export type ImpactMetric = {
  value: string;
  label: string;
  description: string;
};

/** Props for BlockQuote author/link; omits empty placeholders so nothing renders. */
export function testimonialAttribution(author?: TestimonialAuthor): {
  author?: { name: string };
  link?: { href: string; label: string };
} {
  const name = author?.name?.trim();
  const href = author?.linkedInHref?.trim();

  return {
    ...(name ? { author: { name } } : {}),
    ...(href ? { link: { href, label: "LinkedIn" } } : {}),
  };
}

/** Prefer strong heading; drop to body when a quote would overflow the fixed slide. */
export function testimonialQuoteVariant(
  quote: string,
): "heading-strong-s" | "body-default-m" {
  return quote.length > 140 ? "body-default-m" : "heading-strong-s";
}

export const experienceContent = {
  hero: {
    title: "Experience",
    subheadline:
      "10+ years building high-scale backends and user-facing products, from messaging for 900M+ users at Meta to an AI product I built and run end to end.",
    lead: "Senior product & backend engineer across big tech (Meta, Morgan Stanley, Credit Suisse), enterprise SaaS (Flybits) and a startup I co-founded (CourseCorrect), where I build with AI coding agents and own everything from hybrid search and the AI assistant to production operations.",
  },
  metrics: {
    items: [
      {
        value: "900M+",
        label: "Users",
        description:
          "Developed features impacting over 900M users across Messenger & Instagram Direct at Meta.",
      },
      {
        value: "5+",
        label: "Years of Go",
        description:
          "Built and maintained distributed microservices at Flybits in Go, PostgreSQL, AWS and Kubernetes.",
      },
      {
        value: "98%",
        label: "Manual Savings",
        description:
          "Architected dynamic campaign lifecycle automation at Flybits for enterprise clients.",
      },
      {
        value: "~89%",
        label: "Cloud Spend Cut",
        description:
          "Took CourseCorrect's GCP bill from ~$116 to ~$13 a month by benchmarking and moving Postgres to a free-tier VM, with no feature removed.",
      },
    ] satisfies ImpactMetric[],
  },
  work: {
    title: "Career History",
    experiences: [
      {
        company: "CourseCorrect",
        role: "Co-Founder & CTO",
        startDate: "June 2025",
        endDate: "Present",
        roleFocus: "Full-Stack Architecture, AI Search Systems & Product Ownership",
        tags: ["TypeScript", "Next.js", "React", "Hono", "Node.js", "PostgreSQL", "pgvector", "Gemini / Vertex AI", "GCP"],
        state: "active",
        links: [
          {
            label: "Live product",
            href: "https://coursecorrect.fyi",
            external: true,
          },
          {
            label: "Case study",
            href: projectPath("coursecorrect"),
          },
        ],
        achievements: [
          {
            segments: [
              { text: "AI-Native Development:", strong: true },
              {
                text: " Built and shipped the platform in a stack largely new to me (TypeScript, Next.js and modern React; Node.js only briefly, in a 2015 internship), including my first hybrid search engine and LLM assistant, by directing AI coding agents. I owned the architecture, decisions and acceptance criteria, and required every change to be verifiable: tests against real SQL, benchmarks before decisions, staged rollouts.",
              },
            ],
          },
          {
            segments: [
              { text: "Hybrid Search:", strong: true },
              {
                text: " Replaced MongoDB/Qdrant with PostgreSQL hybrid search: tsvector ranking and HNSW vector retrieval (768-d) fused with reciprocal rank fusion, plus typo correction against the catalogue's own vocabulary (pg_trgm). Golden-query tests run on a deterministic fake embedding model.",
              },
            ],
          },
          {
            segments: [
              { text: "AI Assistant (\"Cora\") & Privacy:", strong: true },
              {
                text: " SSE-streaming Gemini 2.5 Flash advisor grounded in pgvector retrieval over ~74k courses. Daily limits per user and per network, with IP addresses stored only as daily keyed hashes (7-day retention); site-wide consent management (GDPR/PIPEDA) with search text redacted from analytics.",
              },
            ],
          },
          {
            segments: [
              { text: "Bounded AI Spend:", strong: true },
              {
                text: " The public chat endpoint has hard ceilings per request, per visitor and per day: input caps, a Gemini thinking and output budget, per-route rate limits, and a switch to turn chat off.",
              },
            ],
          },
          {
            segments: [
              { text: "Cost & Infrastructure:", strong: true },
              {
                text: " Cut cloud spend ~89% (~$116 to ~$13 a month) by moving from Cloud SQL to self-managed Postgres 18 on a free-tier VM, after benchmarking the real queries on a restored copy of production. Half-precision vectors (halfvec) halved the HNSW index (288 to 144 MB) to fit 1 GB of RAM; private networking, IAP access, tested restores and an automated patch window. Traced a ~$60/month leak to a blog proxy with no timeout through billing SKUs and logs, and contained it the same day.",
              },
            ],
          },
          {
            segments: [
              { text: "Testing & Open Source:", strong: true },
              {
                text: " 900+ backend tests run the real SQL (full-text, pgvector, triggers, migrations) in an in-process Postgres, with external AI and auth services faked. Open-sourced the API and frontend after scrubbing the git history, with CI running the tests and a secret scan.",
              },
            ],
          },
          {
            segments: [
              { text: "Data Pipeline:", strong: true },
              {
                text: " Two-stage Cloud Run Jobs: Crawlee/Playwright saves each provider page's raw HTML (Coursera, edX, Udemy and more) to Cloud Storage, then Gemini extracts normalized course records, with JSON-LD overrides. Re-runnable without re-scraping.",
              },
            ],
          },
          {
            segments: [
              { text: "Full-Stack UI & State Management:", strong: true },
              {
                text: " Designed a fully responsive Next.js 15 interface featuring a reusable split-view paradigm, real-time shortlist synchronization, stateful bookmark limits, and session-aware chat persistence across routes.",
              },
            ],
          },
        ],
      },
      {
        company: "Flybits",
        role: "Senior Software Engineering Consultant",
        startDate: "Apr 2023",
        endDate: "Dec 2025",
        roleFocus: "Engineering Leadership, Architecture & Client Delivery",
        tags: ["Go", "Microservices", "System Design", "UI/UX Strategy"],
        state: "default",
        achievements: [
          {
            segments: [
              { text: "Served as " },
              { text: "Engineering Lead", strong: true },
              { text: " for the " },
              { text: "Flow Visualizer", strong: true },
              {
                text: ", a mission-critical platform upgrade enhancing marketer workflows and platform usability.",
              },
            ],
          },
          {
            segments: [
              { text: "Led technical development for the " },
              { text: "Merchant Offers Solution", strong: true },
              {
                text: ", enabling local merchants to deliver targeted rewards programs.",
              },
            ],
          },
          {
            segments: [
              {
                text: "Influenced product design and UX strategy by bridging cross-functional collaboration between engineering and the Solutions team.",
              },
            ],
          },
          {
            segments: [
              {
                text: "Spearheaded discovery and architecture for core content positioning and ranking systems.",
              },
            ],
          },
          {
            segments: [
              {
                text: "Mentored junior engineers on clean code practices, system efficiency, and architectural patterns.",
              },
            ],
          },
        ],
      },
      {
        company: "Meta",
        role: "Software Engineer (Server - Well-Being Org)",
        startDate: "Feb 2022",
        endDate: "May 2023",
        roleFocus: "Security, Scale & Privacy Infrastructure",
        tags: ["Hack/PHP", "End-to-End Encryption", "Distributed Systems"],
        state: "default",
        achievements: [
          {
            segments: [
              { text: "Owned mission-critical " },
              { text: "End-to-End Encryption (E2EE)", strong: true },
              {
                text: " projects across Facebook Messenger and Instagram Direct platforms.",
              },
            ],
          },
          {
            segments: [
              {
                text: "Architected safety and well-being features for Messenger group chats and community messaging.",
              },
            ],
          },
          {
            segments: [
              { text: "Maintained exceptionally high code quality standards: achieved " },
              { text: ">80% overall test coverage", strong: true },
              { text: ", " },
              { text: "100% critical path coverage", strong: true },
              { text: ", and " },
              { text: "0 post-release QA bugs", strong: true },
              { text: "." },
            ],
          },
          {
            segments: [
              { text: "Recognized as a " },
              { text: "Top 25% Privacy Contributor", strong: true },
              {
                text: " at Meta and a top Docuthon contributor, and a dedicated mentor for engineering interns within the Well-Being organization.",
              },
            ],
          },
        ],
      },
      {
        company: "Flybits",
        role: "Senior Backend Engineer",
        startDate: "May 2019",
        endDate: "Jan 2022",
        roleFocus: "Distributed Backend & Data Lifecycles",
        tags: ["Go", "PostgreSQL", "MongoDB", "AWS", "Kubernetes", "Docker",],
        state: "default",
        achievements: [
          {
            segments: [
              {
                text: "Owned end-to-end design and implementation of multi-service backend features.",
              },
            ],
          },
          {
            segments: [
              {
                text: "Built dynamic location-based content and push notification lifecycle automation, reducing manual setup time by ",
              },
              {
                text: "98% for Flybits' largest enterprise client",
                strong: true,
              },
              { text: "." },
            ],
          },
          {
            segments: [
              { text: "Scaled push notification systems to support " },
              { text: "6M+ users per campaign", strong: true },
              {
                text: ", implementing automatic failure recovery, starvation prevention, and resumption mechanisms.",
              },
            ],
          },
          {
            segments: [
              {
                text: "Designed Templatization 2.0 to simplify user journey creation across the platform.",
              },
            ],
          },
          {
            segments: [
              {
                text: "Mentored junior engineers on system design principles, clean code quality, domain knowledge, and testing best practices.",
              },
            ],
          },
        ],
      },
      {
        company: "Morgan Stanley",
        role: "Senior Associate Developer (Collateral Management)",
        startDate: "Aug 2017",
        endDate: "Apr 2019",
        roleFocus: "Enterprise Data Warehousing & Regulatory Compliance",
        tags: ["Java 8", "IBM DB2", "Sybase", "Scala"],
        state: "default",
        achievements: [
          {
            segments: [
              { text: "Developed core software for " },
              { text: "OneSource", strong: true },
              {
                text: " (enterprise Collateral Management data warehouse) and implemented systems for ",
              },
              {
                text: "Uncleared Margin Rules (UMR) Phase 4",
                strong: true,
              },
              { text: " regulatory compliance." },
            ],
          },
        ],
      },
      {
        company: "Credit Suisse",
        role: "Technical Analyst",
        startDate: "Jul 2015",
        endDate: "Jul 2017",
        roleFocus: "Enterprise Full-Stack Applications",
        tags: ["Java 8", "Spring Boot", "JavaScript (ExtJS 6)", "MongoDB", "C#/.NET",],
        state: "default",
        achievements: [
          {
            segments: [
              { text: "Prime Services IT:", strong: true },
              {
                text: " Developed Client Workstation, a consolidated management portal for CSRs using JavaScript (ExtJS 6), Java 8 (Spring Boot), and MongoDB.",
              },
            ],
          },
          {
            segments: [
              { text: "Trade Management:", strong: true },
              {
                text: " Maintained and enhanced the Front Office Cash Sourcing (FOCash) system using C#/.NET, VBA, and Java.",
              },
            ],
          },
        ],
      },
      {
        company: "Built.io (Raw Eng.)",
        role: "Software Engineering Intern",
        startDate: "Jan 2015",
        endDate: "Jun 2015",
        roleFocus: "Backend Engineering & Platform Infrastructure",
        tags: ["Node.js", "JavaScript", "Flatiron", "React", "Asynchronous I/O",],
        state: "default",
        achievements: [
          {
            segments: [
              { text: "Worked on the core " },
              {
                text: "Mobile Backend-as-a-Service (MBaaS)",
                strong: true,
              },
              {
                text: " product using Node.js (Flatiron framework) and React.",
              },
            ],
          },
          {
            segments: [
              {
                text: "Gained foundational experience with non-blocking I/O, event loop mechanics, and asynchronous architecture in JavaScript.",
              },
            ],
          },
        ],
      },
    ] satisfies WorkExperience[],
  },
  testimonials: {
    title: "Testimonials",
    linkedInHref: "https://www.linkedin.com/in/iamankurj/",
    /** Fixed slide height (rem) so autoplay doesn’t jump between quote lengths. */
    slideMinHeight: 18,
    items: [
      {
        quote:
          "One of the brightest minds and one of the best engineers I worked with",
        author: { name: "", linkedInHref: "" },
      },
      {
        quote:
          "His tenacity, problem solving, technical abilities and commitment make him an invaluable team player",
        author: { name: "", linkedInHref: "" },
      },
      {
        quote: 'Never lacked dedication and always had "go-to" attitude',
        author: { name: "", linkedInHref: "" },
      },
      {
        quote:
          "Energetic, full of new ideas, and stakeholders appreciated working with him",
        author: { name: "", linkedInHref: "" },
      },
      {
        quote: "Delivered on multiple projects with great efficiency",
        author: { name: "", linkedInHref: "" },
      },
      {
        quote: "Exceeded expectations on many occasions",
        author: { name: "", linkedInHref: "" },
      },
      {
        quote:
          "Very proactive person who makes sure the job gets done and is always ready to share ideas openly and discuss through",
        author: { name: "", linkedInHref: "" },
      },
    ] satisfies TestimonialItem[],
  },
} as const;

export function experienceLinePlainText(line: ExperienceLine): string {
  return line.segments.map((segment) => segment.text).join("");
}
