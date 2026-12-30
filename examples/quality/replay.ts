import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { runProcess } from "../../packages/core/src/workflows/lib/processes.ts";

const cp = process.env.JUNIT_CP;
if (!cp) throw new Error("Set JUNIT_CP to the absolute JUnit 4 and Hamcrest classpath");
const file = process.env.PDD_CASE;
let sequence = "A,undo,B,redo"; // Promoted regression, independent of further model runs.
if (file) {
  const report = JSON.parse(await readFile(file, "utf8"));
  if (report.module !== "MCEditor.tla" || report.property !== "Safe" || report.result.loop ||
      report.result.steps[0]?.variables.event !== '"init"') throw new Error("Unsupported case");
  sequence = report.result.steps.slice(1).map((step: { variables: { event: string } }) => {
    const event = JSON.parse(step.variables.event);
    if (!["A", "B", "undo", "redo"].includes(event)) throw new Error("Unknown event");
    return event;
  }).join(",");
}
const cwd = process.cwd();
const build = await mkdtemp(join(tmpdir(), "editor-test-"));
try {
  const env = { ...process.env, EDIT_SEQUENCE: sequence };
  if (!file) delete env.PDD_TOKEN;
  const options = { cwd, env, signal: new AbortController().signal, timeoutMs: 30000 };
  const compile = await runProcess(["javac", "-proc:none", "-cp", cp, "-d", build,
    "Editor.java", join(import.meta.dirname, "EditorTest.java")], options);
  if (compile.exit_code !== 0) throw new Error("Compilation failed");
  const test = await runProcess(["java", "-cp", build + delimiter + cp, "org.junit.runner.JUnitCore", "EditorTest"], options);
  if (test.exit_code !== 0) throw new Error("Editor regression failed");
  process.stdout.write(test.stdout);
} finally {
  await rm(build, { recursive: true, force: true });
}
