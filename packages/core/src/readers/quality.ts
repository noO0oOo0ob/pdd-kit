import type { ProcessResult } from "../workflows/lib/processes.ts";

export type Observation = "holds" | "violated" | "unknown";

// A process failure may be a compiler error, a broken fixture or an abort.
// Require a single explicit observation from this invocation after a clean exit.
export function observation(run: ProcessResult, token: string): Observation {
  if (run.exit_code !== 0 || run.error || run.timed_out || run.left_running ||
      run.stdout_open || run.stderr_open || run.stdout_truncated || run.stderr_truncated) return "unknown";
  const markers = run.stdout.split(/\r?\n/).filter(line => line.startsWith("PDD_OBSERVATION "));
  if (markers.length !== 1) return "unknown";
  for (const value of ["holds", "violated"] as const) {
    if (markers[0] === `PDD_OBSERVATION ${token} ${value}`) return value;
  }
  return "unknown";
}
