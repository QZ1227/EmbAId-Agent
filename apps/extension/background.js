import { hostPattern, PAGE_CHAT_PATH, privateStorage } from "./connection.js";

const ACTION_TITLE = "Ask about this page";
const PAGE_URL = /^https?:\/\//;
const HTTP_ERRORS = {
  401: "The sandbox key is invalid or revoked. Check your connection settings.",
  403: "This request requires a sandbox key with no website origins configured.",
  404: "This API does not provide page chat. Update your EmbAId instance or check the address.",
  413: "The selected page text is too large.",
  422: "The question or selected page text could not be read.",
  429: "The project has reached its request limit. Try again in a moment.",
  503: "The project model could not answer. Check your model setup and try again.",
};

chrome.action.onClicked.addListener(async (tab) => {
  try {
    if (!PAGE_URL.test(tab.url ?? "")) throw new Error("unsupported page");
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["overlay.js"] });
    await chrome.action.setBadgeText({ tabId: tab.id, text: "" });
    await chrome.action.setTitle({ tabId: tab.id, title: ACTION_TITLE });
  } catch {
    await chrome.action.setBadgeText({ tabId: tab.id, text: "!" });
    await chrome.action.setTitle({
      tabId: tab.id,
      title: "Page Chat is available on standard web pages. Open a website and try again.",
    });
  }
});

async function handleMessage(message, sender) {
  if (message.type === "page-chat-options") {
    await chrome.runtime.openOptionsPage();
    return {};
  }

  const storage = await privateStorage();
  const { connection } = await storage.get("connection");
  if (!connection) return { endpoint: null, error: "Connect to your EmbAId API first." };

  const { origin, key } = connection;
  const endpoint = origin + PAGE_CHAT_PATH;
  const granted = await chrome.permissions.contains({ origins: [hostPattern(origin)] });
  if (!granted) return { endpoint: null, error: "Grant access to your API in settings." };
  if (message.type === "page-chat-config") return { endpoint };

  if (message.endpoint !== endpoint) {
    return { error: "The API destination changed. Reopen Page Chat to review it before sending." };
  }

  const question = message.question?.trim();
  const pageText = message.pageText?.trim();
  if (!question || question.length > 2000 || !pageText || pageText.length > 12000) {
    return { error: "Enter a question on a page with readable text." };
  }

  const url = new URL(sender.url);
  url.search = "";
  url.hash = "";
  url.username = "";
  url.password = "";
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": key },
      body: JSON.stringify({ message: question, page_text: pageText, page_url: url.href }),
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(28000),
    });
    if (!response.ok) {
      return { error: HTTP_ERRORS[response.status] ?? "The API could not answer. Try again." };
    }
    const { answer } = await response.json();
    if (typeof answer !== "string" || !answer.trim()) {
      return { error: "The API returned an empty answer." };
    }
    return { answer, source: url.href };
  } catch {
    return { error: "Could not reach your EmbAId API. Check the address and try again." };
  }
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (
    sender.id !== chrome.runtime.id ||
    !sender.tab ||
    sender.frameId !== 0 ||
    !PAGE_URL.test(sender.url ?? "") ||
    !["page-chat-config", "page-chat-options", "page-chat-send"].includes(message?.type)
  ) {
    return false;
  }
  handleMessage(message, sender).then(respond, () => {
    respond({ error: "Page Chat could not complete the request. Reopen it and try again." });
  });
  return true;
});
