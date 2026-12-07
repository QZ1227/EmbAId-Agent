import { apiOrigin, hostPattern, privateStorage } from "./connection.js";

const form = document.querySelector("form");
const originInput = document.querySelector("#origin");
const keyInput = document.querySelector("#key");
const clear = document.querySelector("#clear");
const status = document.querySelector("#status");
const actions = [...form.querySelectorAll("button")];
let connection;

function setBusy(busy) {
  for (const action of actions) action.disabled = busy;
}

try {
  setBusy(true);
  const storage = await privateStorage();
  ({ connection } = await storage.get("connection"));
  if (connection) {
    originInput.value = connection.origin;
    keyInput.placeholder = "Leave blank to keep the saved key for this API";
  }
  setBusy(false);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    let origin;
    try {
      origin = apiOrigin(originInput.value.trim());
    } catch {
      status.textContent = "Use an HTTPS API origin or an HTTP localhost origin without a path.";
      return;
    }
    const key = keyInput.value.trim() || (connection?.origin === origin ? connection.key : "");
    if (!/^sbx_[A-Za-z0-9_-]+$/.test(key)) {
      status.textContent = "Enter a project sandbox key starting with sbx_.";
      return;
    }
    setBusy(true);
    try {
      const pattern = hostPattern(origin);
      // This call stays inside the submit gesture so Chrome can display its prompt.
      if (!(await chrome.permissions.request({ origins: [pattern] }))) {
        status.textContent = "Host access was declined. The connection was not changed.";
        return;
      }
      const previous = connection && hostPattern(connection.origin);
      await storage.set({ connection: { origin, key } });
      connection = { origin, key };
      if (previous && previous !== pattern) {
        await chrome.permissions.remove({ origins: [previous] });
      }
      keyInput.value = "";
      keyInput.placeholder = "Leave blank to keep the saved key for this API";
      status.textContent = "Connection saved. Open a website and click the EmbAId toolbar icon.";
    } catch {
      status.textContent = "Could not save the connection. Check site access and try again.";
    } finally {
      setBusy(false);
    }
  });

  clear.addEventListener("click", async () => {
    setBusy(true);
    try {
      const previous = connection && hostPattern(connection.origin);
      await storage.remove("connection");
      connection = undefined;
      if (previous) await chrome.permissions.remove({ origins: [previous] });
      originInput.value = "";
      keyInput.value = "";
      keyInput.placeholder = "sbx_…";
      status.textContent = "Disconnected.";
    } catch {
      status.textContent = "Could not finish disconnecting. Check site access in Chrome settings.";
    } finally {
      setBusy(false);
    }
  });
} catch {
  status.textContent = "Extension storage is unavailable. Reload the extension and try again.";
}
