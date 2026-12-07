"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";

import { IconArrowRight, IconCheck, IconChevronDown } from "@/components/icons";
import { usePoll } from "@/lib/hooks";
import { useI18n, type TranslateFn } from "@/lib/i18n";
import { useLaunchStatus, type LaunchStatus } from "@/lib/launch";

interface LaunchStep {
  id: string;
  title: string;
  cta: string;
  href: string;
  done: boolean;
}

function stepsFor(data: LaunchStatus, t: TranslateFn): LaunchStep[] {
  return [
    { id: "knowledge", title: t("onboarding.stepKnowledge"), cta: t("onboarding.ctaKnowledge"), href: "/knowledge#knowledge-import", done: data.hasDocuments },
    { id: "index", title: t("onboarding.stepIndexed"), cta: t("onboarding.ctaIndexed"), href: "/knowledge#knowledge-documents", done: data.indexed },
    { id: "customize", title: t("onboarding.stepCustomize"), cta: t("onboarding.ctaCustomize"), href: "/widget#widget-studio", done: data.customized },
    { id: "embed", title: t("onboarding.stepEmbed"), cta: t("onboarding.ctaEmbed"), href: "/embed#embed-keys", done: data.hasKey },
    { id: "test", title: t("onboarding.stepTest"), cta: t("onboarding.ctaTest"), href: "/embed#embed-test", done: data.tested },
    { id: "live", title: t("onboarding.stepLive"), cta: t("onboarding.ctaLive"), href: "/embed#verify", done: data.live },
  ];
}

function focusTarget(hash: string) {
  const target = document.getElementById(hash);
  if (!target) return false;
  target.scrollIntoView?.({ block: "center" });
  target.focus({ preventScroll: true });
  return true;
}

export function OnboardingBar({ projectId }: { projectId: string }) {
  const { t } = useI18n();
  const { data, reload } = useLaunchStatus(projectId);
  const [open, setOpen] = useState<boolean | null>(null);
  const [completed, setCompleted] = useState<string[]>([]);
  const previousDone = useRef<Set<string> | null>(null);
  const announcementTimer = useRef<number | null>(null);
  const steps = useMemo(() => data ? stepsFor(data, t) : [], [data, t]);
  usePoll(Boolean(data?.hasDocuments && !data.indexed), reload);
  // The bar lives in the app shell, so re-read progress whenever the user moves on.
  const pathname = usePathname();
  useEffect(() => reload(), [pathname, reload]);

  useEffect(() => {
    if (!steps.length) return;
    const done = new Set(steps.filter((step) => step.done).map((step) => step.id));
    const newlyDone = previousDone.current
      ? [...done].filter((id) => !previousDone.current?.has(id))
      : [];
    previousDone.current = done;
    if (!newlyDone.length) return;
    const frame = window.requestAnimationFrame(() => {
      setCompleted(newlyDone);
      if (announcementTimer.current !== null) window.clearTimeout(announcementTimer.current);
      announcementTimer.current = window.setTimeout(() => setCompleted([]), 4500);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [steps]);

  useEffect(() => () => {
    if (announcementTimer.current !== null) window.clearTimeout(announcementTimer.current);
  }, []);

  if (!data) return null;

  function followStep(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const [path, hash] = href.split("#");
    if (path !== pathname || !hash || !focusTarget(hash)) return;
    event.preventDefault();
    window.history.replaceState(window.history.state, "", href);
  }
  const doneCount = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  // New projects see every step; once most of the work is done the bar stays compact.
  const expanded = open ?? doneCount < 2;

  return (
    <section className="launch" aria-label={t("onboarding.title")}>
      <div className="launch__head">
        <div className="launch__summary">
          <span className="launch__title">{t("onboarding.title")}</span>
          <span className="launch__count">
            {doneCount}/{steps.length}
          </span>
        </div>

        <div
          className="launch__meter"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={doneCount}
          aria-label={t("onboarding.title")}
        >
          {steps.map((s) => (
            <span key={s.id} data-done={s.done || undefined} data-recent={completed.includes(s.id) || undefined} title={s.title} />
          ))}
        </div>

        {next ? (
          <Link href={next.href} className="launch__next" onClick={(event) => followStep(event, next.href)}>
            <span>{t("onboarding.next")}</span>
            <b>{next.title}</b>
            <IconArrowRight size={14} />
          </Link>
        ) : (
          <span className="launch__done">
            <IconCheck size={14} />
            {t("onboarding.allDone")}
          </span>
        )}

        <button type="button" className="launch__toggle" aria-expanded={expanded} onClick={() => setOpen(!expanded)}>
          {expanded ? t("onboarding.collapse") : t("onboarding.showAll")}
          <IconChevronDown size={14} />
        </button>
      </div>

      <div className="launch__announcement" aria-live="polite">
        {completed.length ? t("onboarding.completedStep", {
          step: steps.filter((step) => completed.includes(step.id)).map((step) => step.title).join(" · "),
        }) : null}
      </div>

      {expanded ? (
        <ol className="launch__steps">
          {steps.map((step, i) => (
            <li key={step.id} data-done={step.done || undefined} data-next={step === next || undefined} data-recent={completed.includes(step.id) || undefined}>
              <span className="launch__mark" aria-hidden>
                {step.done ? <IconCheck size={13} /> : i + 1}
              </span>
              <div className="launch__step">
                <b>{step.title}</b>
                {step.done ? <small>{t("onboarding.done")}</small> : <Link href={step.href} onClick={(event) => followStep(event, step.href)}>{step.cta}</Link>}
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
