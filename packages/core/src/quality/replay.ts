import { randomUUID } from "node:crypto";
import { runProcess, type ProcessResult } from "../workflows/lib/processes.ts";

export type Observation = "holds" | "violated" | "unknown";
export type Policy = "fixed" | "probe" | "accepted";

export function classify(base: Observation, head: Observation) {
  if (base === "unknown" || head === "unknown") return "inconclusive";
  if (head === "holds") return base === "holds" ? "not-reproduced" : "fixed";
  return base === "holds" ? "regression" : "pre-existing";
}

// A process failure may be a compiler error, a broken fixture or an abort.
// Require a single explicit observation from this invocation after a clean exit.
export function observation(run: ProcessResult, token: string): Observation {
  if (run.exit_code !== 0 || run.error || run.timed_out || run.left_running ||
      run.stdout_open || run.stderr_open || run.stdout_truncated || run.stderr_truncated) return "unknown";
  const lines = run.stdout.split(/\r?\n/).filter(line => line.startsWith("PDD_OBSERVATION "));
  if (lines.length !== 1) return "unknown";
  for (const result of ["holds", "violated"] as const) {
    if (lines[0] === `PDD_OBSERVATION ${token} ${result}`) return result;
  }
  return "unknown";
}

export async function replay(cwd: string, command: readonly string[], input: string, timeoutMs: number, signal: AbortSignal) {
  const token = randomUUID();
  const run = await runProcess(command, {
    cwd, signal, timeoutMs, maxStdoutBytes: 4 * 1024 * 1024,
    env: { ...process.env, PDD_CASE: input, PDD_TOKEN: token },
  });
  return {
    observation: observation(run, token),
    exit: run.exit_code,
    timedOut: run.timed_out,
    truncated: !!(run.stdout_truncated || run.stderr_truncated),
  };
}
