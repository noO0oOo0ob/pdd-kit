import { temporary } from "./support/hermetic.ts";
import "./support/setup.ts";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import test from "node:test";
import { runProcess } from "../src/workflows/lib/processes.ts";

const root = resolve(import.meta.dirname, "../../..");
const example = join(root, "examples", "quality");
const model = join(example, "Editor.model");

test("real TLC witness, JUnit replay, reversed revisions and standalone regression", {
  skip: process.env.PDD_KIT_REAL_QUALITY !== "1" && "Set PDD_KIT_REAL_QUALITY=1 with TLC_JAR and JUNIT_CP",
}, async () => {
  assert.ok(process.env.TLC_JAR && process.env.JUNIT_CP, "Supply absolute TLC_JAR and JUNIT_CP");
  const tmp = temporary();
  const invoke = async (args: string[], code: number, cwd = tmp) => {
    const run = await runProcess([process.execPath, ...args], { cwd, signal: new AbortController().signal, timeoutMs: 30000 });
    assert.equal(run.exit_code, code, run.stderr + run.stdout);
    return run.stdout;
  };
  const cli = [join(root, "bin", "pdd-kit.mjs"), "tool", "quality"];
  const check = [...cli, "check", join(model, "MCEditor.tla"), "--jar", process.env.TLC_JAR];
  const candidate = [...check, "--config", join(model, "probes", "Stale.cfg")];
  const baseline = [...check, "--config", join(model, "MCEditor.cfg")];
  assert.equal(JSON.parse(await invoke([...baseline, "--policy", "fixed", "--out", "ok"], 0)).result, "pass");
  assert.equal(JSON.parse(await invoke([...candidate, "--policy", "probe", "--out", "probe"], 0)).result, "counterexample");
  await invoke([...candidate, "--policy", "fixed", "--out", "fixed"], 1);
  await invoke([...candidate, "--policy", "accepted", "--decision", "EX-1", "--out", "accepted"], 0);
  assert.equal(JSON.parse(await readFile(join(tmp, "accepted", "check.json"), "utf8")).decision, "EX-1");
  assert.equal(JSON.parse(await invoke([...candidate, "--policy", "probe", "--timeout", "1", "--out", "partial"], 3)).result, "unchecked");
  const witness = JSON.parse(await readFile(join(tmp, "fixed", "check.json"), "utf8"));
  assert.match(witness.result.violation, /NoStaleRedo/);
  assert.equal(witness.result.steps[0].variables.event, '"init"');
  const adapter = join(example, "replay.ts");
  const base = join(example, "base");
  const head = join(example, "head");
  const compare = (folder: string, from: string, to: string, out: string, code: number) =>
    invoke([...cli, "compare", folder, "--base", from, "--head", to, "--out", out,
      ...folder === "fixed" ? ["--gate", "EDIT-1"] : [], "--", process.execPath, adapter], code).then(JSON.parse);
  assert.equal((await compare("probe", base, head, "advisory", 0)).blocked, false);
  const failure = await compare("fixed", base, head, "regression", 1);
  assert.equal(failure.finding, "regression");
  assert.equal(failure.blocked, true);
  assert.equal(failure.before.observation, "holds");
  assert.equal(failure.after.observation, "violated");
  assert.deepEqual(JSON.parse(await readFile(join(tmp, "regression", "case.json"), "utf8")), witness);
  assert.deepEqual(JSON.parse(await readFile(join(tmp, "regression", "comparison.json"), "utf8")), failure);
  assert.equal((await compare("fixed", head, base, "repair", 0)).finding, "fixed");
  assert.match(await invoke([adapter], 0, base), /OK \(1 test\)/);
  await invoke([adapter], 1, head);
});
