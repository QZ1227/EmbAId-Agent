import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";

import { I18nProvider } from "@/lib/i18n";
import { Field, Input, Select, Textarea } from "./ui";

it("associates the label with the ordinary control and includes its visible hint", async () => {
  render(
    <Field label="Email" hint="Use your work address">
      <Input type="email" />
    </Field>,
  );
  const email = screen.getByRole("textbox", { name: "Email" });
  expect(email).toHaveAccessibleDescription("Use your work address");
  await userEvent.click(screen.getByText("Email"));
  expect(email).toHaveFocus();
});

it("retains control IDs, explicit descriptions and separate information controls", () => {
  render(
    <I18nProvider>
      <Field label="Pages" htmlFor="page-count" info="Read more about page limits">
        <Input id="page-count" aria-describedby="page-note" />
      </Field>
      <p id="page-note">Existing field instructions</p>
      <Field label="Theme"><Select id="theme"><option>Dark</option></Select></Field>
      <Field label="Notes"><Textarea /></Field>
    </I18nProvider>,
  );
  expect(screen.getByRole("textbox", { name: "Pages" })).toHaveAccessibleDescription("Existing field instructions");
  expect(screen.getByRole("combobox", { name: "Theme" })).toHaveAttribute("id", "theme");
  expect(screen.getByRole("textbox", { name: "Notes" })).toBeInTheDocument();
  expect(document.querySelector('label[for="page-count"] button')).toBeNull();
  expect(screen.getByRole("button")).toBeInTheDocument();
});

it("names a compound field as a group and leaves the control names intact", () => {
  render(
    <Field label="Color" hint="Pick a hue or enter hex">
      <div>
        <Input type="color" aria-label="Color picker" />
        <Input aria-label="Hex code" />
      </div>
    </Field>,
  );
  expect(screen.getByRole("group", { name: "Color" })).toHaveAccessibleDescription("Pick a hue or enter hex");
  expect(screen.getByLabelText("Color picker")).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Hex code" })).toBeInTheDocument();
});
