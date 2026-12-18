import "server-only";
import { generateText } from "ai";
import db from "@/lib/db";
import { getModel } from "@/lib/ai/providers";

/** Same contract as the proposal provider: Gemini only, every attempt logged, fails closed. */
export async function callIdeasModel(userId: string, system: string, prompt: string): Promise<string> {
  const choice = { provider: "gemini" as const, model: process.env.PROPOSAL_GEMINI_MODEL || "gemini-2.5-flash" };
  let model;
  try {
    model = await getModel(choice.provider, choice.model, userId);
  } catch {
    throw Error("providerUnavailable");
  }
  const startedAt = new Date();
  const row = await db.aiCall.create({ data: { userId, feature: "field_ideas", ...choice, status: "interrupted", durationMs: 0, startedAt } });
  const signal = AbortSignal.timeout(45000);
  try {
    const result = await generateText({ model, system, prompt, temperature: 0.4, maxOutputTokens: 2000, maxRetries: 0, abortSignal: signal });
    await db.aiCall.update({
      where: { id: row.id },
      data: {
        status: result.finishReason === "stop" ? "ok" : "truncated",
        inputTokens: result.totalUsage.inputTokens ?? null,
        outputTokens: result.totalUsage.outputTokens ?? null,
        durationMs: Date.now() - startedAt.getTime(),
      },
    });
    if (result.finishReason !== "stop") throw Error("providerUnavailable");
    return result.text;
  } catch (e) {
    if (!(e instanceof Error && e.message === "providerUnavailable")) {
      await db.aiCall.update({ where: { id: row.id }, data: { status: signal.aborted ? "timed_out" : "error", durationMs: Date.now() - startedAt.getTime() } });
    }
    throw Error("providerUnavailable");
  }
}
