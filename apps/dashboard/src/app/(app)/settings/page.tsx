"use client";

import { useState } from "react";

import { PageHeader, RequireProject } from "@/components/page";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Field,
  InlineNotice,
  InlineSuccess,
  Input,
  Select,
  Tabs,
} from "@/components/ui";
import type { ChatProvider, EmbeddingProvider, Project } from "@/lib/api/types";
import { CHAT_PROVIDER_OPTIONS, EMBEDDING_PROVIDER_OPTIONS, useApiHealth } from "@/lib/providers";
import { errorMessage } from "@/lib/hooks";
import { useI18n, type TranslateFn } from "@/lib/i18n";
import { useProjects } from "@/lib/project-context";
import { Webhooks } from "./webhooks";

type Tab = "general" | "webhooks";

function General({ project, t }: { project: Project; t: TranslateFn }) {
  const { update, remove } = useProjects();
  const [name, setName] = useState(project.name);
  const [chatProvider, setChatProvider] = useState<ChatProvider>(project.chat_provider);
  const [embeddingProvider, setEmbeddingProvider] = useState<EmbeddingProvider>(
    project.embedding_provider,
  );
  const [chatModel, setChatModel] = useState(project.chat_model);
  const [embeddingModel, setEmbeddingModel] = useState(project.embedding_model);
  const health = useApiHealth();
  const providerStatus = health?.providers ?? null;
  // Only the pgvector column has a fixed size, so a mismatch breaks uploads there.
  const dimensionMismatch =
    health?.search_backend === "postgres" && health.embeddings?.status === "mismatch"
      ? health.embeddings
      : null;
  const embeddingChanged =
    embeddingProvider !== project.embedding_provider || embeddingModel !== project.embedding_model;
  const providerLabel = (label: string | null, id: string) => {
    const name = label ?? t("project.providerCompatible");
    return providerStatus && providerStatus[id] === false
      ? t("project.providerMissing", { name })
      : name;
  };
  const chatExample = CHAT_PROVIDER_OPTIONS.find((o) => o.id === chatProvider)?.example ?? "";
  const embeddingExample =
    EMBEDDING_PROVIDER_OPTIONS.find((o) => o.id === embeddingProvider)?.example ?? "";
  const [threshold, setThreshold] = useState(project.confidence_threshold);
  const [staleness, setStaleness] = useState(project.staleness_days);
  const [systemPrompt, setSystemPrompt] = useState(project.system_prompt ?? "");
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const draftMatchesProject = name === project.name
    && chatProvider === project.chat_provider
    && chatModel === project.chat_model
    && embeddingProvider === project.embedding_provider
    && embeddingModel === project.embedding_model
    && threshold === project.confidence_threshold
    && staleness === project.staleness_days
    && systemPrompt === (project.system_prompt ?? "");

  async function save() {
    setBusy(true);
    setSaved(false);
    setSaveError(null);
    try {
      const updated = await update(project.id, {
        name: name.trim() || project.name,
        chat_provider: chatProvider,
        chat_model: chatModel.trim() || project.chat_model,
        embedding_provider: embeddingProvider,
        embedding_model: embeddingModel.trim() || project.embedding_model,
        confidence_threshold: threshold,
        staleness_days: staleness,
        system_prompt: systemPrompt || null,
      });
      setName((current) => current === name ? updated.name : current);
      setChatModel((current) => current === chatModel ? updated.chat_model : current);
      setEmbeddingModel((current) => current === embeddingModel ? updated.embedding_model : current);
      setSaved(true);
    } catch (err) {
      setSaveError(errorMessage(t, err));
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!window.confirm(t("project.deleteConfirm"))) return;
    setDeleting(true);
    try {
      await remove(project.id);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="stack">
    <Card>
      <CardHeader title={t("settings.general")} />
      <CardBody>
        <Field label={t("project.projectName")}>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t("project.chatProvider")}>
          <Select
            value={chatProvider}
            onChange={(e) => {
              const next = e.target.value as ChatProvider;
              setChatProvider(next);
              // a model name belongs to its provider: suggest one for the new provider
              setChatModel(
                next === project.chat_provider
                  ? project.chat_model
                  : (CHAT_PROVIDER_OPTIONS.find((o) => o.id === next)?.example ?? ""),
              );
            }}
          >
            {CHAT_PROVIDER_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {providerLabel(option.label, option.id)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("project.chatModel")}>
          <Input
            value={chatModel}
            placeholder={t("project.modelPlaceholder", { example: chatExample })}
            onChange={(e) => setChatModel(e.target.value)}
          />
        </Field>
        <Field label={t("project.embeddingProvider")}>
          <Select
            value={embeddingProvider}
            onChange={(e) => {
              const next = e.target.value as EmbeddingProvider;
              setEmbeddingProvider(next);
              setEmbeddingModel(
                next === project.embedding_provider
                  ? project.embedding_model
                  : (EMBEDDING_PROVIDER_OPTIONS.find((o) => o.id === next)?.example ?? ""),
              );
            }}
          >
            {EMBEDDING_PROVIDER_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {providerLabel(option.label, option.id)}
              </option>
            ))}
          </Select>
        </Field>
        {dimensionMismatch && (
          <InlineNotice>
            {t("project.dimensionMismatch", {
              configured: dimensionMismatch.configured_dimensions ?? "?",
              actual: dimensionMismatch.actual_dimensions ?? "?",
              model: dimensionMismatch.model ?? "",
            })}
          </InlineNotice>
        )}
        <Field
          label={t("project.embeddingModel")}
          hint={embeddingChanged ? t("project.embeddingChangeHint") : undefined}
        >
          <Input
            value={embeddingModel}
            placeholder={t("project.modelPlaceholder", { example: embeddingExample })}
            onChange={(e) => setEmbeddingModel(e.target.value)}
          />
        </Field>
        <Field label={t("project.confidenceThreshold")} info={t("project.confidenceThresholdHint")}>
          <Input
            type="number"
            step="0.05"
            min="0"
            max="1"
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
          />
        </Field>
        <Field label={t("project.stalenessDays")} info={t("project.stalenessDaysHint")}>
          <Input
            type="number"
            min="1"
            value={staleness}
            onChange={(e) => setStaleness(Number(e.target.value))}
          />
        </Field>
        <Field label={t("project.systemPrompt")}>
          <Input
            value={systemPrompt}
            placeholder={t("project.systemPromptPlaceholder")}
            onChange={(e) => setSystemPrompt(e.target.value)}
          />
        </Field>
        <div role="status">
          {saved && draftMatchesProject && <InlineSuccess>{t("settings.generalSaved")}</InlineSuccess>}
        </div>
        {saveError && <div role="alert"><InlineNotice>{saveError}</InlineNotice></div>}
        <Button variant="primary" loading={busy} onClick={() => void save()}>
          {t("common.save")}
        </Button>
      </CardBody>
    </Card>

    <Card>
      <CardHeader title={t("settings.dangerZone")} subtitle={t("project.deleteConfirm")} />
      <CardBody>
        <Button variant="dangerSolid" loading={deleting} onClick={() => void onDelete()}>
          {t("project.deleteProject")}
        </Button>
      </CardBody>
    </Card>
    </div>
  );
}

export default function SettingsPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("general");

  return (
    <>
      <PageHeader title={t("settings.title")} subtitle={t("settings.subtitle")} />
      <RequireProject>
        {(projectId) => (
          <ProjectSettings projectId={projectId} tab={tab} setTab={setTab} t={t} />
        )}
      </RequireProject>
    </>
  );
}

function ProjectSettings({
  projectId,
  tab,
  setTab,
  t,
}: {
  projectId: string;
  tab: Tab;
  setTab: (tab: Tab) => void;
  t: TranslateFn;
}) {
  const { current } = useProjects();

  return (
    <>
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "general", label: t("settings.tabGeneral") },
          { value: "webhooks", label: t("settings.tabWebhooks") },
        ]}
      />
      {tab === "general" && current && <General key={current.id} project={current} t={t} />}
      {tab === "webhooks" && <Webhooks key={projectId} projectId={projectId} />}
    </>
  );
}
