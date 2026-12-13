import { describe, expect, it } from "vitest";

import {
  experienceContent,
  experienceLinePlainText,
  testimonialAttribution,
  testimonialQuoteVariant,
} from "../resources/experience";

describe("experienceContent", () => {
  it("includes the career history hero copy", () => {
    expect(experienceContent.hero).toEqual({
      title: "Experience",
      subheadline:
        "10+ years building high-scale backends and user-facing products, from messaging for 900M+ users at Meta to an AI product I built and run end to end.",
      lead: "Senior product & backend engineer across big tech (Meta, Morgan Stanley, Credit Suisse), enterprise SaaS (Flybits) and a startup I co-founded (CourseCorrect), where I build with AI coding agents and own everything from hybrid search and the AI assistant to production operations.",
    });
  });

  it("includes the impact metrics for the top stat strip", () => {
    expect(experienceContent.metrics.items).toHaveLength(4);
    expect(experienceContent.metrics.items.map((item) => item.value)).toEqual([
      "900M+",
      "5+",
      "98%",
      "~89%",
    ]);
    expect(experienceContent.metrics.items[0].label).toBe("Users");
    expect(experienceContent.metrics.items[0].description).toContain(
      "Messenger & Instagram Direct",
    );
    expect(experienceContent.metrics.items[2].label).toBe("Manual Savings");
    expect(experienceContent.metrics.items[3].description).toContain(
      "~$116 to ~$13 a month",
    );
  });

  it("lists work experiences from the experience page spec", () => {
    const experiences = experienceContent.work.experiences;

    expect(experiences.map((experience) => experience.company)).toEqual([
      "CourseCorrect",
      "Flybits",
      "Meta",
      "Flybits",
      "Morgan Stanley",
      "Credit Suisse",
      "Built.io (Raw Eng.)",
    ]);
    expect(experiences[0]).toMatchObject({
      role: "Co-Founder & CTO",
      company: "CourseCorrect",
      startDate: "June 2025",
      endDate: "Present",
      state: "active",
      links: [
        {
          label: "Live product",
          href: "https://coursecorrect.fyi",
          external: true,
        },
        {
          label: "Case study",
          href: "/tech/projects/coursecorrect",
        },
      ],
    });
    expect(experiences[1]).toMatchObject({
      role: "Senior Software Engineering Consultant",
      startDate: "Apr 2023",
      endDate: "Dec 2025",
      roleFocus: "Engineering Leadership, Architecture & Client Delivery",
      tags: ["Go", "Microservices", "System Design", "UI/UX Strategy"],
      state: "default",
    });
    expect(experiences[1].achievements).toHaveLength(5);
    expect(experienceLinePlainText(experiences[1].achievements[0])).toContain(
      "Flow Visualizer",
    );
    expect(experiences.at(-1)?.role).toBe("Software Engineering Intern");
    expect(experiences.at(-1)?.tags).toContain("Node.js");
  });

  it("includes the legacy testimonials for the carousel", () => {
    expect(experienceContent.testimonials.title).toBe("Testimonials");
    expect(experienceContent.testimonials.items).toHaveLength(7);
    expect(experienceContent.testimonials.items[0].quote).toContain(
      "brightest minds",
    );
    expect(experienceContent.testimonials.items[0].author).toEqual({
      name: "",
      linkedInHref: "",
    });
    expect(experienceContent.testimonials.slideMinHeight).toBeGreaterThan(0);
    expect(experienceContent.testimonials.linkedInHref).toContain("linkedin.com");
  });
});

describe("testimonialAttribution", () => {
  it("omits author and link when placeholders are blank", () => {
    expect(testimonialAttribution({ name: "", linkedInHref: "" })).toEqual({});
    expect(testimonialAttribution(undefined)).toEqual({});
  });

  it("passes BlockQuote author and LinkedIn link when filled", () => {
    expect(
      testimonialAttribution({
        name: "Alex",
        linkedInHref: "https://www.linkedin.com/in/alex/",
      }),
    ).toEqual({
      author: { name: "Alex" },
      link: {
        href: "https://www.linkedin.com/in/alex/",
        label: "LinkedIn",
      },
    });
  });
});

describe("testimonialQuoteVariant", () => {
  it("keeps strong heading for typical quote lengths", () => {
    expect(testimonialQuoteVariant("Short quote")).toBe("heading-strong-s");
  });

  it("drops to body when a quote would overflow the fixed slide", () => {
    const longQuote = "a".repeat(141);
    expect(testimonialQuoteVariant(longQuote)).toBe("body-default-m");
  });
});
