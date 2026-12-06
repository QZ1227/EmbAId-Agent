import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, NetworkError } from "@/lib/api/errors";
import { I18nProvider } from "@/lib/i18n";

import EmbedPage from "./page";

const mocks = vi.hoisted(() => ({
  verify: vi.fn(),
  list: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/auth/context", () => ({
  useAuth: () => ({ api: { apiKeys: {
    list: mocks.list,
    verifyPublishable: mocks.verify,
    update: mocks.update,
  } } }),
}));
vi.mock("@/components/page", () => ({
  PageHeader: () => null,
  RequireProject: ({ children }: { children: (id: string) => ReactNode }) => children("proj_test"),
}));
vi.mock("@/components/install-verifier", () => ({ InstallVerifier: () => null }));

const STORAGE_KEY = "embaid.embed.proj_test";
const SAVED_KEY = "pub_existing_key";
const KEY = {
  id: "key_exact",
  key_prefix: "pub_valid",
  project_id: "proj_test",
  name: "Website",
  type: "publishable",
  allowed_origins: ["https://shop.example"],
  rate_limit_per_minute: 20,
  created_at: "2026-01-01T00:00:00Z",
  revoked_at: null,
};

function page() {
  return render(<I18nProvider><EmbedPage /></I18nProvider>);
}

function enterKey(key: string) {
  fireEvent.change(screen.getByPlaceholderText("pub_..."), { target: { value: key } });
}

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("embaid.locale", "en");
  mocks.verify.mockReset();
  mocks.update.mockReset();
  mocks.list.mockResolvedValue([]);
});

describe("Embed deployment", () => {
  it("rejects a deceptive key prefix without replacing the deployed key", async () => {
    window.localStorage.setItem(STORAGE_KEY, SAVED_KEY);
    mocks.verify.mockImplementation((_projectId: string, key: string) =>
      key === SAVED_KEY
        ? Promise.resolve(KEY)
        : Promise.reject(new ApiError(404, "invalid_publishable_key", "invalid")),
    );
    page();
    enterKey("pub_invalid");
    fireEvent.click(screen.getByRole("button", { name: "Redeploy" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Copy a full, active publishable key/);
    expect(mocks.verify).toHaveBeenCalledWith("proj_test", "pub_invalid");
    expect(mocks.update).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(SAVED_KEY);
    expect(screen.getByText(/data-key="pub_existing_key"/)).toBeVisible();
    expect(screen.queryByText(/data-key="pub_invalid"/)).not.toBeInTheDocument();
  });

  it("validates the exact key and retains allowed website origins when deploying", async () => {
    mocks.verify.mockResolvedValue(KEY);
    mocks.update.mockResolvedValue(KEY);
    page();
    enterKey("pub_valid_key");
    fireEvent.click(screen.getByRole("button", { name: "Deploy" }));

    await waitFor(() => expect(window.localStorage.getItem(STORAGE_KEY)).toBe("pub_valid_key"));
    expect(mocks.verify).toHaveBeenCalledWith("proj_test", "pub_valid_key");
    expect(mocks.update).toHaveBeenCalledWith("proj_test", "key_exact", {
      allowed_origins: ["https://shop.example", window.location.origin],
    });
    expect(screen.getByText(/data-key="pub_valid_key"/)).toBeVisible();
  });

  it("removes a previously stored key after the server definitively rejects it", async () => {
    window.localStorage.setItem(STORAGE_KEY, SAVED_KEY);
    mocks.verify.mockRejectedValue(new ApiError(404, "invalid_publishable_key", "invalid"));
    page();

    expect(await screen.findByRole("alert")).toHaveTextContent(/Copy a full, active publishable key/);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.queryByText(/data-key="pub_existing_key"/)).not.toBeInTheDocument();
  });

  it("retains a stored key when an older API does not have key verification", async () => {
    window.localStorage.setItem(STORAGE_KEY, SAVED_KEY);
    mocks.verify.mockRejectedValue(new ApiError(404, "error", "Not Found"));
    page();
    await act(async () => undefined);

    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(SAVED_KEY);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    enterKey("pub_new_key");
    fireEvent.click(screen.getByRole("button", { name: "Redeploy" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Could not verify the key/);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(SAVED_KEY);
  });

  it("keeps the stored key on network failure or a late rejection for an older key", async () => {
    window.localStorage.setItem(STORAGE_KEY, SAVED_KEY);
    mocks.verify.mockRejectedValueOnce(new NetworkError("disconnected"));
    const first = page();
    await act(async () => undefined);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(SAVED_KEY);
    first.unmount();

    let rejectVerification!: (error: ApiError) => void;
    const oldVerification = new Promise((_resolve, reject) => { rejectVerification = reject; });
    mocks.verify.mockImplementation((_projectId: string, key: string) =>
      key === SAVED_KEY ? oldVerification : Promise.resolve({ ...KEY, allowed_origins: [] }),
    );
    page();
    enterKey("pub_valid_key");
    fireEvent.click(screen.getByRole("button", { name: "Redeploy" }));
    await waitFor(() => expect(window.localStorage.getItem(STORAGE_KEY)).toBe("pub_valid_key"));
    await act(async () => rejectVerification(new ApiError(404, "invalid_publishable_key", "invalid")));

    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("pub_valid_key");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
