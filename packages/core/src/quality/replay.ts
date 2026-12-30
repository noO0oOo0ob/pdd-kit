import { observation } from "../readers/quality.ts";
import { Secret } from "../secret.mjs";
import { randomUUID } from "node:crypto";
import { runProcess } from "../workflows/lib/processes.ts";

export type Observation = "holds" | "violated" | "unknown";
export type Policy = "fixed" | "probe" | "accepted";

export function classify(base: Observation, head: Observation) {
  if (base === "unknown" || head === "unknown") return "inconclusive";
  if (head === "holds") return base === "holds" ? "not-reproduced" : "fixed";
  return base === "holds" ? "regression" : "pre-existing";
}

export { observation };

export async function replay(cwd: string, command: readonly string[], input: string, timeoutMs: number, signal: AbortSignal) {
  const token = randomUUID();
  const run = await runProcess(command, {
    cwd, signal, timeoutMs, maxStdoutBytes: 4 * 1024 * 1024,
    env: { ...process.env, PDD_CASE: input, LC_ALL: "C.UTF-8" },
    secretEnv: { name: "PDD_TOKEN", value: Secret.of(token)! },
  });
  return {
    observation: observation(run, token),
    exit: run.exit_code,
    timedOut: run.timed_out,
    truncated: !!(run.stdout_truncated || run.stderr_truncated),
  };
}
