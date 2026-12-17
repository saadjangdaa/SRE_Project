import "server-only";
import { z } from "zod";

const API = "https://api.anthropic.com/v1/messages";
const MODEL = "claude-sonnet-5-5";

/** Calls Claude with a forced tool so the reply is structured JSON, then validates it with Zod. */
export async function askStructured<T>(opts: {
  system: string; content: unknown[]; toolName: string; schema: z.ZodType<T>; inputSchema: Record<string, unknown>;
}): Promise<T> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("AI is not configured (ANTHROPIC_API_KEY missing)");
  const res = await fetch(API, {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL, max_tokens: 1024, system: opts.system,
      messages: [{ role: "user", content: opts.content }],
      tools: [{ name: opts.toolName, description: "Return the structured answer", input_schema: opts.inputSchema }],
      tool_choice: { type: "tool", name: opts.toolName },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error("AI service error");
  const json = await res.json();
  const block = (json.content as { type: string; input?: unknown }[]).find((b) => b.type === "tool_use");
  const parsed = opts.schema.safeParse(block?.input);
  if (!parsed.success) throw new Error("AI returned an unexpected answer");
  return parsed.data;
}
