import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { CrawlProgress as Progress } from "@/lib/api/types";
import { createTranslator } from "@/lib/i18n";
import { CrawlProgress, parseCrawlPageLimit } from "./crawl-progress";

describe("crawl page limit", () => {
  it.each([["", 25], ["1", 1], ["500", 500], ["0", null], ["501", null], ["2.5", null]])(
    "parses %j as %s",
    (input, limit) => expect(parseCrawlPageLimit(input)).toBe(limit),
  );
});

it("announces crawl progress, then indexing and completion with partial failures", () => {
  const t = createTranslator("en");
  const progress: Progress = {
    phase: "crawling",
    pages_fetched: 2,
    pages_failed: 1,
    page_error: "The website returned 403 Forbidden.",
    documents_total: 0,
    documents_indexed: 0,
    documents_failed: 0,
  };
  const { rerender } = render(
    <CrawlProgress progress={progress} sourceReady={false} locale="en" t={t} />,
  );
  expect(screen.getByRole("status")).toHaveTextContent("Crawling · Pages fetched: 2");
  expect(screen.queryByRole("progressbar")).toBeNull();

  rerender(
    <CrawlProgress
      progress={{ ...progress, phase: "indexing", documents_total: 2 }}
      sourceReady={false}
      locale="en"
      t={t}
    />,
  );
  expect(screen.getByRole("progressbar")).toHaveAccessibleName("Indexing · 0/2 documents processed");

  rerender(
    <CrawlProgress
      progress={{ ...progress, phase: "finished", documents_total: 2, documents_indexed: 1, documents_failed: 1 }}
      sourceReady
      locale="en"
      t={t}
    />,
  );
  expect(screen.getByRole("status")).toHaveTextContent("Crawl complete · Documents indexed: 1");
  expect(screen.getByRole("status")).toHaveTextContent("Documents that failed to index: 1");
  expect(screen.getByRole("status")).toHaveTextContent("The website returned 403 Forbidden.");
});
