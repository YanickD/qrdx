import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";

// A tool's handler gets its input after the SDK has validated it, with the
// keys the schema doesn't have already gone. The route has the JSON-RPC body
// as sent (it reads it to count messages), so it keeps it for the length of
// the request and a tool can ask what its call really sent, to tell the
// caller what was ignored (lib/qr-design/ignored-keys.ts). Nothing is kept
// after the request.

const sentMessages = new AsyncLocalStorage<unknown>();

/** Runs `handle` with the request's JSON-RPC body (one message or a batch) at hand. */
export function withSentMessages<T>(body: unknown, handle: () => T): T {
  return sentMessages.run(body, handle);
}

interface ToolCall {
  id?: unknown;
  method?: unknown;
  params?: { name?: unknown; arguments?: unknown };
}

/**
 * The arguments of the tools/call for `tool` with JSON-RPC id `id`, as the
 * client sent them; undefined when the body isn't at hand or holds no such
 * call.
 */
export function sentArguments(id: unknown, tool: string): unknown {
  const body = sentMessages.getStore();
  const messages = (Array.isArray(body) ? body : [body]) as ToolCall[];
  const call = messages.find(
    (message) =>
      typeof message === "object" &&
      message !== null &&
      message.id === id &&
      message.method === "tools/call" &&
      message.params?.name === tool,
  );
  return call?.params?.arguments;
}
