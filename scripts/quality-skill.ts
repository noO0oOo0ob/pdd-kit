import { containedFolder } from "../packages/core/src/backends/contained-writes.ts";
import { printedTail } from "../packages/core/src/workflows/lib/printed-path.ts";
import { lstat, readlink, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { commandProgram } from "../packages/core/src/program-launch.ts";
import { sh } from "../packages/core/src/shell-lines.ts";
import { runProcess } from "../packages/core/src/workflows/lib/processes.ts";

const root = resolve(import.meta.dirname, "..");
const cache = join(root, ".cache");
const bundle = join(cache, "pdd-quality-skill");
const skill = join(homedir(), ".agents", "skills", "pdd-quality");
const options = { cwd: root, signal: new AbortController().signal, timeoutMs: 300000 };

async function owned() {
  try {
    if ((await lstat(skill)).isSymbolicLink() && await readlink(skill) === bundle) return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw err;
  }
  throw new Error("Another pdd-quality entry exists. Leaving it untouched.");
}

async function install() {
  await owned();
  const javac = commandProgram("javac", root);
  if (!javac) throw new Error("Put a JDK on PATH first.");
  const path = [dirname(process.execPath), dirname(javac)].join(":");
  const cli = join(root, "bin", "pdd-kit.mjs");
  const node = process.execPath;
  const demo = join(root, "scripts", "quality-demo.ts");
  const launcher = sh`#!/bin/sh
set -eu
export PATH=${path}:"$PATH"
case "\${1-}" in
  root) printf '%s\\n' ${root} ;;
  demo) exec ${node} ${demo} ;;
  check) shift
    exec ${node} ${cli} tool quality check "$@" --jar ${join(cache, "quality-demo", "tla2tools.jar")} ;;
  *) exec ${node} ${cli} tool quality "$@" ;;
esac
`.text;
  const run = await runProcess([process.execPath, demo], options);
  process.stdout.write(printedTail(run.stdout));
  process.stderr.write(printedTail(run.stderr));
  if (run.exit_code !== 0 || run.timed_out || run.error || run.left_running) throw new Error("Demo failed. No skill linked.");
  const files = await containedFolder(root);
  try {
    const guide = await readFile(join(root, "apps/skills/core/pdd-quality/SKILL.md"));
    await files.launcher(join(bundle, "quality"), launcher);
    const probe = await runProcess([join(bundle, "quality"), "--help"], options);
    if (probe.exit_code !== 0 || !probe.stdout || probe.timed_out || probe.error) throw new Error("Launcher failed");
    await files.replace(join(bundle, "SKILL.md"), guide);
  } finally {
    files.close();
  }
  await linkBundle(true);
  console.log("Ready: $pdd-quality");
}

async function linkBundle(install: boolean) {
  const home = await containedFolder(homedir());
  try {
    await home.bundleLink(skill, bundle, install);
  } finally {
    home.close();
  }
}

async function main() {
  if (process.platform === "win32") throw new Error("Use a POSIX environment");
  if (process.argv.length === 3) {
    if (process.argv[2] === "install") return install();
    if (process.argv[2] === "uninstall") {
      if (await owned()) await linkBundle(false);
      console.log("Unlinked pdd-quality. The checkout and its cache are unchanged.");
      return;
    }
  }
  throw new Error("Usage: node scripts/quality-skill.ts install|uninstall");
}
await main();
