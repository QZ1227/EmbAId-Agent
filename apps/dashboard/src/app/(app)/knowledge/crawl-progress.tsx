import { Badge } from "@/components/ui";
import type { CrawlProgress as Progress } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import type { Locale, TranslateFn } from "@/lib/i18n";
import { formatSourceError } from "./crawl-error-messages";
import styles from "./source-status.module.css";

export const DEFAULT_CRAWL_PAGES = 25;
export const MAX_CRAWL_PAGES = 500;

export function parseCrawlPageLimit(input: string): number | null {
  const text = input.trim();
  if (!text) return DEFAULT_CRAWL_PAGES;
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return value >= 1 && value <= MAX_CRAWL_PAGES ? value : null;
}

export function CrawlProgress({
  progress,
  sourceReady,
  locale,
  t,
}: {
  progress: Progress;
  sourceReady: boolean;
  locale: Locale;
  t: TranslateFn;
}) {
  const failed = progress.pages_failed + progress.documents_failed;
  const number = (value: number) => formatNumber(value, locale);
  const indexed = number(progress.documents_indexed);
  const completed = number(progress.documents_indexed + progress.documents_failed);
  const total = number(progress.documents_total);

  return (
    <div className={styles.progress} role="status" aria-atomic="true">
      {progress.phase === "crawling" && (
        <Badge tone="info">
          <span className={styles.activity} aria-hidden />
          {t("knowledge.crawlFetching", { count: number(progress.pages_fetched) })}
        </Badge>
      )}
      {progress.phase === "indexing" && (
        <>
          <Badge tone="info">
            <span className={styles.activity} aria-hidden />
            {t("knowledge.crawlIndexing", { completed, total })}
          </Badge>
          <progress
            className={styles.meter}
            aria-label={t("knowledge.crawlIndexing", { completed, total })}
            value={progress.documents_indexed + progress.documents_failed}
            max={progress.documents_total}
          />
        </>
      )}
      {progress.phase === "finished" && sourceReady && (
        <span className={styles.completion}>
          <Badge tone={failed ? "warning" : "success"}>
            {t("knowledge.crawlComplete", { indexed })}
          </Badge>
        </span>
      )}
      {progress.pages_failed > 0 && (
        <span className={styles.progressDetail}>
          {t("knowledge.crawlFetchFailures", { count: number(progress.pages_failed) })}
          {progress.page_error ? ` ${formatSourceError(progress.page_error, locale)}` : ""}
        </span>
      )}
      {progress.documents_failed > 0 && (
        <span className={styles.progressDetail}>
          {t("knowledge.crawlIndexFailures", { count: number(progress.documents_failed) })}
        </span>
      )}
    </div>
  );
}
