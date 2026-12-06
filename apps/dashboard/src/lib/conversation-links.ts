export function conversationHref(id?: string | null, query?: string | null): string {
  const params = new URLSearchParams();
  if (id) params.set("id", id);
  if (query) params.set("q", query);
  return params.size ? "/conversations?" + params.toString() : "/conversations";
}

export function conversationTraceHref(messageId: string, conversationId: string, query: string): string {
  const params = new URLSearchParams({ message: messageId, conversation: conversationId });
  if (query) params.set("q", query);
  return "/trace?" + params.toString();
}
