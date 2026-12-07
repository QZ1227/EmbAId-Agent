import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OnboardingBar } from "./onboarding-bar";
import { I18nProvider } from "@/lib/i18n";

const state = vi.hoisted(() => ({
  pathname: "/",
  tested: false,
  reload: vi.fn(),
}));

vi.mock("next/navigation", () => ({ usePathname: () => state.pathname }));
vi.mock("@/lib/launch", () => ({
  useLaunchStatus: () => ({
    data: {
      hasDocuments: true,
      indexed: true,
      tested: state.tested,
      customized: true,
      hasKey: true,
      hasOrigins: true,
      live: false,
      liveAt: null,
    },
    reload: state.reload,
  }),
}));

function checklist() {
  return (
    <I18nProvider>
      <OnboardingBar projectId="proj_test" />
      <div id="embed-test" tabIndex={-1}>Test target</div>
    </I18nProvider>
  );
}

beforeEach(() => {
  window.localStorage.setItem("embaid.locale", "zh-TW");
  state.pathname = "/";
  state.tested = false;
});

describe("OnboardingBar", () => {
  it("guides both next-step links to the test action", () => {
    render(checklist());
    expect(screen.getByRole("link", { name: /下一步\s*試答驗證/ })).toHaveAttribute("href", "/embed#embed-test");
    fireEvent.click(screen.getByRole("button", { name: "全部步驟" }));
    expect(screen.getByRole("link", { name: /部署並用右下角機器人測試/ })).toHaveAttribute("href", "/embed#embed-test");
  });

  it("focuses the test action when already on the embed page", () => {
    state.pathname = "/embed";
    render(checklist());
    fireEvent.click(screen.getByRole("link", { name: /下一步\s*試答驗證/ }));
    expect(screen.getByText("Test target")).toHaveFocus();
    expect(window.location.hash).toBe("#embed-test");
  });

  it("updates the meter, announces completion, and advances to website verification", async () => {
    const { rerender } = render(checklist());
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "4");
    state.tested = true;
    rerender(checklist());
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "5");
    await waitFor(() => expect(screen.getByText("已完成：試答驗證")).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /下一步\s*確認網站上線/ })).toHaveAttribute("href", "/embed#verify");
  });
});
