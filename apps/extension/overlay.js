(() => {
  const PAGE_TEXT_LIMIT = 12000;
  const IGNORE = [
    "script", "style", "noscript", "template", "svg", "canvas", "iframe",
    "nav", '[role="navigation"]', "aside", "form", "button", "textarea",
    "input", "select", "footer", "[contenteditable]", "[hidden]",
    "[data-embaid-page-chat]",
  ].join(",");

  function readPage() {
    const root = document.querySelector('main, [role="main"]') ??
      document.querySelector("article") ?? document.body;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          const style = getComputedStyle(node);
          return node.matches(IGNORE) || style.display === "none" ||
            style.contentVisibility === "hidden" || style.opacity === "0"
            ? NodeFilter.FILTER_REJECT
            : NodeFilter.FILTER_ACCEPT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const range = document.createRange();
    const chunks = [];
    let length = 0;
    let visited = 0;
    for (
      let node = walker.nextNode();
      node && length < PAGE_TEXT_LIMIT && visited < 20000;
      node = walker.nextNode()
    ) {
      visited += 1;
      if (node.nodeType !== Node.TEXT_NODE || !node.data.trim()) continue;
      if (getComputedStyle(node.parentElement).visibility !== "visible") continue;
      range.selectNodeContents(node);
      if (!Array.from(range.getClientRects()).some(({ width, height }) => width > 0 && height > 0)) {
        continue;
      }
      const text = node.data.replace(/\s+/g, " ").trim();
      chunks.push(text);
      length += text.length + 1;
    }
    return chunks.join(" ").slice(0, PAGE_TEXT_LIMIT).replace(/[\uD800-\uDBFF]$/, "").trim();
  }

  if (globalThis.embaidPageChat?.host.isConnected) {
    globalThis.embaidPageChat.focus();
    return;
  }

  const previousFocus = document.activeElement;
  const host = document.createElement("div");
  host.dataset.embaidPageChat = "";
  const shadow = host.attachShadow({ mode: "closed" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync([
    ":host { all: initial !important; position: fixed !important; z-index: 2147483647 !important; right: 1rem !important; bottom: 1rem !important; }",
    "* { box-sizing: border-box; }",
    "section { width: min(23rem, calc(100vw - 2rem)); max-height: calc(100dvh - 2rem); overflow: auto; border: 1px solid #64748b; border-radius: 16px; padding: 1rem; color: #f8fafc; background: #172033; box-shadow: 0 12px 40px #0007; font: 14px/1.5 system-ui, sans-serif; color-scheme: dark; }",
    "header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }",
    "h2, p { margin: 0; }",
    "h2 { font-size: 1.05rem; }",
    "#disclosure { margin: .65rem 0; color: #cbd5e1; overflow-wrap: anywhere; }",
    "label { display: block; margin-bottom: .25rem; }",
    "input { width: 100%; font: inherit; background: #101727; color: inherit; border: 1px solid #64748b; border-radius: 8px; padding: .55rem; }",
    "button { font: inherit; color: inherit; background: none; border: 1px solid #64748b; border-radius: 8px; padding: .35rem .7rem; cursor: pointer; }",
    "button[type=submit] { color: #111827; background: #a4c5ff; border-color: transparent; font-weight: 650; }",
    "button:disabled { opacity: .55; cursor: default; }",
    "button:focus-visible, input:focus-visible, a:focus-visible { outline: 2px solid #a4c5ff; outline-offset: 2px; }",
    "#actions { display: flex; gap: .5rem; flex-wrap: wrap; margin-top: .6rem; }",
    "#result, #status { overflow-wrap: anywhere; }",
    "#status:not(:empty), #result:not([hidden]) { margin-top: .75rem; }",
    "#answer { white-space: pre-wrap; }",
    "a { color: #a4c5ff; }",
  ].join("\n"));
  shadow.adoptedStyleSheets = [sheet];
  function element(tag, attributes = {}, text) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (text) node.textContent = text;
    return node;
  }

  const panel = element("section", { "aria-labelledby": "title" });
  const header = element("header");
  const title = element("h2", { id: "title" }, "Ask this page");
  const close = element("button", { type: "button", "aria-label": "Close Page Chat" }, "×");
  header.append(title, close);
  const disclosure = element("p", { id: "disclosure" }, "Checking your EmbAId connection…");
  const form = element("form");
  const question = element("input", { id: "question", maxlength: "2000", required: "" });
  const actions = element("div", { id: "actions" });
  const send = element("button", { type: "submit", disabled: "" }, "Send");
  const settings = element("button", { type: "button" }, "API settings");
  actions.append(send, settings);
  form.append(element("label", { for: "question" }, "Question"), question, actions);
  const status = element("p", { id: "status", role: "status" });
  const result = element("div", { id: "result", "aria-live": "polite", hidden: "" });
  const answer = element("p", { id: "answer" });
  const source = element("a", { target: "_blank", rel: "noreferrer" }, "Source page");
  result.append(answer, source);
  panel.append(header, disclosure, form, status, result);
  shadow.append(panel);
  let endpoint;

  const focus = () => (endpoint ? question : settings).focus();
  globalThis.embaidPageChat = { host, focus };
  document.documentElement.append(host);
  focus();

  function dismiss() {
    host.remove();
    delete globalThis.embaidPageChat;
    previousFocus?.focus();
  }

  close.addEventListener("click", (event) => {
    if (event.isTrusted) dismiss();
  });
  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      dismiss();
    }
  });
  settings.addEventListener("click", async (event) => {
    if (!event.isTrusted) return;
    try {
      const reply = await chrome.runtime.sendMessage({ type: "page-chat-options" });
      if (reply.error) status.textContent = reply.error;
    } catch {
      status.textContent = "Open the extension’s Options page from Chrome’s extensions menu.";
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!event.isTrusted || !endpoint || send.disabled || !question.value.trim()) return;
    const pageText = readPage();
    if (!pageText) {
      status.textContent = "No readable text was found on this page.";
      return;
    }
    const pageAtSend = location.pathname + location.search;
    send.disabled = true;
    result.hidden = true;
    status.textContent = "Reading the page and preparing an answer…";
    try {
      const reply = await chrome.runtime.sendMessage({
        type: "page-chat-send",
        endpoint,
        question: question.value,
        pageText,
      });
      if (reply.error) {
        status.textContent = reply.error;
        return;
      }

      if (pageAtSend !== location.pathname + location.search) {
        status.textContent = "The page changed while the answer was prepared. Send a new question.";
        return;
      }
      status.textContent = "";
      answer.textContent = reply.answer;
      source.href = reply.source;
      result.hidden = false;
    } catch {
      status.textContent = "The connection ended. Reopen Page Chat and try again.";
    } finally {
      send.disabled = false;
    }
  });

  chrome.runtime.sendMessage({ type: "page-chat-config" }).then((reply) => {
    endpoint = reply.endpoint;
    if (endpoint) {
      disclosure.textContent = "Send shares your question and this page’s readable text and URL with " +
        endpoint + " and the project’s model provider.";
      send.disabled = false;
      if (shadow.activeElement === settings) focus();
    } else {
      disclosure.textContent = reply.error;
    }
  }).catch(() => {
    disclosure.textContent = "Could not check the connection. Reopen Page Chat or check API settings.";
  });
})();
