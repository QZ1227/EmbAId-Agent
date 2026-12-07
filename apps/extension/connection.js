export const PAGE_CHAT_PATH = "/v1/page-chat";

export function apiOrigin(value) {
  const url = new URL(value);
  const loopback = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (
    (url.protocol !== "https:" && !(loopback && url.protocol === "http:")) ||
    url.username || url.password || url.pathname !== "/" || url.search || url.hash
  ) {
    throw new Error("Enter an HTTPS API origin or an HTTP localhost origin, without a path.");
  }
  return url.origin;
}

export function hostPattern(origin) {
  const { protocol, hostname } = new URL(origin);
  return protocol + "//" + hostname + "/*";
}

export async function privateStorage() {
  const storage = chrome.storage.local;
  await storage.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  return storage;
}
