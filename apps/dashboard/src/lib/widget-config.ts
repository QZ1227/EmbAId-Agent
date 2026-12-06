import type { WidgetConfig } from "@/lib/api/types";

export const DEFAULT_WIDGET_CONFIG: WidgetConfig = {
  greeting: "",
  suggested_questions: [],
  bot_name: "",
  bot_avatar_url: null,
  persona: "",
  accent_color: "#0033ff",
  theme: "auto",
  position: "bottom-right",
};

export function isWidgetCustomized(config: WidgetConfig): boolean {
  return Object.entries(DEFAULT_WIDGET_CONFIG).some(([field, defaultValue]) => {
    const value = config[field as keyof WidgetConfig];
    if (Array.isArray(value)) return value.some((question) => question.trim());
    if (typeof value === "string" && defaultValue === "") return Boolean(value.trim());
    return value !== defaultValue;
  });
}
