import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { refreshLaunchStatus, useLaunchStatus } from "./launch";
import { DEFAULT_WIDGET_CONFIG } from "./widget-config";

const api = vi.hoisted(() => ({
  documents: { list: vi.fn() },
  projects: { getWidgetConfig: vi.fn() },
  apiKeys: { list: vi.fn() },
  conversations: { list: vi.fn() },
}));

vi.mock("@/lib/auth/context", () => ({ useAuth: () => ({ api }) }));

describe("useLaunchStatus", () => {
  beforeEach(() => {
    api.documents.list.mockResolvedValue([]);
    api.projects.getWidgetConfig.mockResolvedValue(DEFAULT_WIDGET_CONFIG);
    api.apiKeys.list.mockResolvedValue([]);
    api.conversations.list.mockReset();
    api.conversations.list.mockResolvedValue({ total: 0, items: [] });
  });

  it("recognizes a persona or appearance change on save", async () => {
    const { result } = renderHook(() => useLaunchStatus("project"));
    await waitFor(() => expect(result.current.data?.customized).toBe(false));
    api.projects.getWidgetConfig.mockResolvedValue({ ...DEFAULT_WIDGET_CONFIG, theme: "dark" });
    act(() => refreshLaunchStatus("project"));
    await waitFor(() => expect(result.current.data?.customized).toBe(true));
    api.projects.getWidgetConfig.mockResolvedValue({ ...DEFAULT_WIDGET_CONFIG, persona: "回答產品問題" });
    act(() => refreshLaunchStatus("project"));
    await waitFor(() => expect(result.current.data?.customized).toBe(true));
    expect(api.projects.getWidgetConfig).toHaveBeenCalledTimes(3);
  });

  it("checks completed answers and keeps dashboard and website milestones independent", async () => {
    const started_at = "2026-12-05T10:00:00Z";
    api.conversations.list.mockImplementation(async (query) => {
      expect(query).toMatchObject({ project_id: "project", completed_only: true, limit: 1 });
      return query.channel === "dashboard" ? { total: 1, items: [{ started_at }] } : { total: 0, items: [] };
    });
    const { result } = renderHook(() => useLaunchStatus("project"));
    await waitFor(() => expect(result.current.data).toMatchObject({ tested: true, live: false }));
    api.conversations.list.mockImplementation(async (query) =>
      query.channel === "widget" && query.is_sandbox === false
        ? { total: 1, items: [{ started_at }] }
        : { total: 0, items: [] },
    );
    act(() => refreshLaunchStatus("project"));
    await waitFor(() => expect(result.current.data).toMatchObject({ tested: false, live: true, liveAt: started_at }));
  });
});
