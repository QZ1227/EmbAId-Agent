import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { InfoHint, Select } from "./ui";
import { I18nProvider } from "@/lib/i18n";

it("discloses help on focus and dismisses it with Escape", () => {
  render(<I18nProvider><InfoHint>Details about this setting.</InfoHint></I18nProvider>);
  const trigger = screen.getByRole("button");
  expect(screen.queryByText("Details about this setting.")).not.toBeInTheDocument();
  fireEvent.focus(trigger);
  expect(screen.getByText("Details about this setting.")).toBeVisible();
  fireEvent.keyDown(trigger, { key: "Escape" });
  expect(screen.queryByText("Details about this setting.")).not.toBeInTheDocument();
});

it("opens and closes on click for touch users", () => {
  render(<I18nProvider><InfoHint>Details about this setting.</InfoHint></I18nProvider>);
  const trigger = screen.getByRole("button");
  fireEvent.click(trigger);
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(trigger);
  expect(trigger).toHaveAttribute("aria-expanded", "false");
});

it("retains a native select and renders a separate decorative chevron", () => {
  render(<Select aria-label="Type"><option>All types</option></Select>);
  const select = screen.getByRole("combobox", { name: "Type" });
  expect(select.parentElement?.querySelector("svg[aria-hidden]")).toBeTruthy();
});
