"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { PageHeader } from "@/components/page";
import { TraceViewer } from "@/components/trace-viewer";
import { LoadingBlock, StateBlock } from "@/components/ui";
import { useAuth } from "@/lib/auth/context";
import { conversationHref } from "@/lib/conversation-links";
import { errorMessage, useAsyncData } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import styles from "../conversations/conversations.module.css";

function TraceHeader({ conversationId, query }: { conversationId: string | null; query: string | null }) {
  const { t } = useI18n();
  return (
    <PageHeader
      title={t("trace.title")}
      subtitle={t("trace.subtitle")}
      actions={
        <Link className={styles.link} href={conversationHref(conversationId, query)}>
          {t(conversationId ? "trace.backToConversation" : "conversations.backToList")}
        </Link>
      }
    />
  );
}

function TraceBody({
  messageId,
  conversationId,
  query,
}: {
  messageId: string;
  conversationId: string | null;
  query: string | null;
}) {
  const { t } = useI18n();
  const { api } = useAuth();
  const { data, loading, error } = useAsyncData(
    (signal) => api.messages.trace(messageId, signal), [messageId],
  );

  return (
    <>
      <TraceHeader conversationId={data?.conversation_id ?? conversationId} query={query} />
      {loading ? <LoadingBlock label={t("common.loading")} /> :
        error || !data ? (
          <StateBlock title={t("trace.notAvailable")} text={error ? errorMessage(t, error) : undefined} />
        ) : <TraceViewer trace={data.trace} />}
    </>
  );
}

function TraceContent() {
  const { t } = useI18n();
  const params = useSearchParams();
  const messageId = params.get("message");
  const conversationId = params.get("conversation");
  const query = params.get("q");

  return messageId ? (
    <TraceBody key={messageId} messageId={messageId} conversationId={conversationId} query={query} />
  ) : (
    <>
      <TraceHeader conversationId={conversationId} query={query} />
      <StateBlock title={t("trace.notAvailable")} />
    </>
  );
}

export default function TracePage() {
  const { t } = useI18n();
  return (
    <Suspense fallback={<LoadingBlock label={t("common.loading")} />}>
      <TraceContent />
    </Suspense>
  );
}
