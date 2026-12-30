import { temporary } from "./support/hermetic.ts";
import "./support/setup.ts";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile, open, readlink } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { containedFolder } from "../src/backends/contained-writes.ts";
import { runTool } from "../src/backends/tool-cli.ts";
import { checkExit } from "../src/quality/cli.ts";
import { classify, observation } from "../src/quality/replay.ts";

async function cli(...args: string[]) {
  let output = "";
  const log = (s: string) => { output += s; };
  const code = await runTool("quality", args[0], args.slice(1), { out: log, err: log });
  return { code, output };
}

test("init preserves local intent, rejects empty and duplicate configuration", async () => {
  const dir = join(temporary(), "Editor.model");
  assert.equal((await cli("init", dir)).code, 0);
  const intent = join(dir, "intent.md");
  await writeFile(intent, "reviewed");
  assert.notEqual((await cli("init", dir)).code, 0);
  assert.equal(await readFile(intent, "utf8"), "reviewed");
  const cfg = join(dir, "bad.cfg");
  await writeFile(cfg, "SPECIFICATION Spec");
  const check = ["check", join(dir, "Bad.tla"), "--out", dir, "--config", cfg, "--policy", "probe"];
  assert.equal((await cli(...check)).code, 2);
  assert.equal((await cli(...check, "--policy", "fixed")).code, 2);
  assert.equal((await cli(...check, "--timeout", "0")).code, 2);
  assert.equal((await cli(...check.slice(0, -1), "accepted")).code, 2);
});

test("incomplete searches never pass, exploratory findings never gate", () => {
  for (const mode of ["fixed", "probe", "accepted"] as const) {
    assert.equal(checkExit(mode, { kind: "pass", generated: 3, distinct: 2 }), 0);
    assert.equal(checkExit(mode, { kind: "counterexample", violation: "x", steps: [] }), mode === "fixed" ? 1 : 0);
    assert.equal(checkExit(mode, { kind: "unchecked", reasons: ["timeout"] }), 3);
    assert.equal(checkExit(mode, { kind: "error", message: "parse", steps: [] }), 3);
  }
});

test("classifies both versions, including incomplete evidence", () => {
  assert.equal(classify("holds", "violated"), "regression");
  assert.equal(classify("violated", "violated"), "pre-existing");
  assert.equal(classify("holds", "holds"), "not-reproduced");
  assert.equal(classify("violated", "holds"), "fixed");
  assert.equal(classify("unknown", "violated"), "inconclusive");
  assert.equal(classify("holds", "unknown"), "inconclusive");
});

test("a timeout, tool failure, stale marker or ambiguous observation cannot become a verdict", () => {
  const run = { stdout: "PDD_OBSERVATION t violated\n", stderr: "", timed_out: false, exit_code: 0 };
  assert.equal(observation(run, "t"), "violated");
  for (const change of [{ timed_out: true }, { exit_code: 1 }, { stdout: "" }, { stdout: run.stdout.repeat(2) },
    { stdout_truncated: true as const }, { stdout: "PDD_OBSERVATION old holds" }]) {
    assert.equal(observation({ ...run, ...change }, "t"), "unknown");
  }
});

test("replays one case in two directories, gates only reviewed regressions, suppresses raw output", async () => {
  const dir = temporary();
  const base = join(dir, "base");
  const head = join(dir, "head");
  for (const cwd of [base, head]) await mkdir(cwd);
  const file = join(dir, "check.json");
  const report = { version: 1, module: "Example.tla", model: "0".repeat(64), policy: "fixed", property: "Safe",
    result: { kind: "counterexample", violation: "invariant Safe is violated",
      steps: [{ index: 1, action: "Init", variables: { x: "1" } }] } };
  await writeFile(file, JSON.stringify(report));
  const args = ["compare", dir, "--base", base, "--head", head];
  const adapter = `console.log('sensitive-log'); console.log('PDD_OBSERVATION', process.env.PDD_TOKEN,
    process.cwd().endsWith('base') ? 'holds' : 'violated')`;
  const run = (folder: string, script: string, ...opts: string[]) =>
    cli(...args, "--out", join(dir, folder), ...opts, "--", process.execPath, "-e", script);
  assert.equal((await run("bad-rev", adapter, "--head-rev", "abc")).code, 2);
  const gated = await run("gated", adapter, "--gate", "R1", "--base-rev", "1".repeat(40), "--head-rev", "2".repeat(40));
  assert.equal(JSON.parse(gated.output).headRev, "2".repeat(40));
  assert.equal(gated.code, 1);
  assert.equal(JSON.parse(gated.output).finding, "regression");
  assert.doesNotMatch(gated.output, /sensitive-log/);
  assert.equal((await run("observe", adapter)).code, 0);
  assert.equal((await run("error", "process.exit(1)")).code, 3);
  assert.equal((await run("timeout", "setTimeout(()=>{},10000)", "--timeout", "30")).code, 3);
  await writeFile(file, JSON.stringify({ ...report, policy: "probe" }));
  assert.equal((await run("bad", adapter, "--gate", "R1")).code, 2);
  await writeFile(file, JSON.stringify({ ...report, result: { ...report.result, steps: [{}] } }));
  assert.equal((await run("malformed", adapter)).code, 2);
});

test("private launcher and link refuse conflicting targets", { skip: process.platform === "win32" }, async () => {
  const root = temporary();
  const files = await containedFolder(root);
  const bundle = join(root, "a bundle");
  const link = join(root, "skills", "example");
  const launcher = join(bundle, "run");
  try {
    await files.newFolder(bundle);
    await assert.rejects(files.newFolder(bundle));
    await files.launcher(launcher, "#!/bin/sh\nexit 0\n");
    await files.bundleLink(link, bundle, true);
    await files.bundleLink(link, bundle, true);
    await assert.rejects(files.bundleLink(link, root, false));
    await assert.rejects(files.launcher(join(link, "run"), "bad"));
    assert.equal(await readlink(link), bundle);
    await files.bundleLink(link, bundle, false);
    const script = await open(launcher, "r");
    try {
      assert.equal((await script.stat()).mode & 0o777, 0o700);
      assert.equal(await script.readFile("utf8"), "#!/bin/sh\nexit 0\n");
    } finally {
      await script.close();
    }
  } finally {
    files.close();
  }
});
