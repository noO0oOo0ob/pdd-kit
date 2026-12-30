import { createHash } from "node:crypto";
import { containedWrites, type ContainedWrites } from "../backends/contained-writes.ts";
import { realPathAsStored } from "../workflows/lib/repository-paths.ts";
import { readFile, readdir } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { readTlcConfig } from "../backends/tla/config.ts";
import { ensureTlaTools, tlaToolsPin } from "../backends/tla/pins.ts";
import { parseTlcOutput, type TlcOutcome } from "../backends/tla/output.ts";
import { runTlc } from "../backends/tla/tlc.ts";
import { classify, replay, type Policy } from "./replay.ts";

const help = `pdd-kit tool quality init <new-folder>
pdd-kit tool quality check <module.tla> --config <file.cfg> --policy fixed|probe|accepted --out <new-folder> [--jar <pinned-jar>] [--decision ID] [--timeout MS]
pdd-kit tool quality compare <check-folder> --base <dir> --head <dir> --out <new-folder> [--base-rev SHA --head-rev SHA] [--gate ID] [--timeout MS] -- <program> [args...]

check requires one invariant or temporal property. Accepted risks require a decision ID.
compare passes PDD_CASE (absolute JSON file) and PDD_TOKEN to a trusted test adapter in each directory.
Print exactly one line PDD_OBSERVATION <token> holds or PDD_OBSERVATION <token> violated and exit 0.
--gate names an independently confirmed requirement. Only fixed checks can gate.
Exit 0 completed, 1 gate failed, 2 invalid invocation or input, 3 incomplete execution.
`;
function validStep(value: unknown, index: number) {
  if (!value || typeof value !== "object") return false;
  const step = value as Record<string, unknown>;
  return step.index === index + 1 && typeof step.action === "string" && !!step.action &&
    !!step.variables && typeof step.variables === "object" && !Array.isArray(step.variables) &&
    Object.values(step.variables).every(v => typeof v === "string");
}

const intent = `# Scenario

## Confirmed requirements and independent oracle
- Give each rule an ID and a source. Describe observable success and failure.

## Environment and boundaries
- List actors, versions, dependencies, ordering, retries and excluded operations.

## Exploratory hypotheses
- Keep unconfirmed properties in probes/ and run them separately.

## Decisions
- Record risk ID, owner, rationale, scope and review trigger.
`;
const digest = (data: string) => createHash("sha256").update(data).digest("hex");
async function create(files: ContainedWrites, file: string, text: string) {
  if (!await files.writeNew(file, text)) throw new Error("Output already exists");
}
const save = (files: ContainedWrites, file: string, data: unknown) =>
  create(files, file, JSON.stringify(data, null, 2) + "\n");

class Invalid extends Error {}
function need(value: string | undefined, field: string): string {
  if (!value?.trim()) throw new Invalid("Missing " + field);
  return value;
}
function id(value: string) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(value)) throw new Invalid("Invalid decision ID");
  return value;
}
function policy(value: string): Policy {
  if (value !== "fixed" && value !== "probe" && value !== "accepted") throw new Invalid("Invalid policy");
  return value;
}

async function fingerprint(cwd: string, config: string) {
  const files = (await readdir(cwd)).filter(name => name.endsWith(".tla")).sort();
  const hashes = await Promise.all(files.map(async name => [name, digest(await readFile(join(cwd, name), "utf8"))]));
  return digest(JSON.stringify([hashes, config]));
}

export function checkExit(mode: Policy, outcome: TlcOutcome) {
  if (outcome.kind === "error" || outcome.kind === "unchecked") return 3;
  return outcome.kind === "counterexample" && mode === "fixed" ? 1 : 0;
}

type Io = { out(text: string): void; err(text: string): void };
export async function runQuality(name: string | undefined, args: readonly string[], io: Io, signal: AbortSignal) {
  if (!name || ["help", "--help", "-h"].includes(name) || args[0] === "--help") {
    io.out(help);
    return 0;
  }
  let files: ContainedWrites | undefined;
  try {
    const split = args.indexOf("--");
    const command = split < 0 ? [] : args.slice(split + 1);
    if (name === "init") {
      if (args.length !== 1) throw new Invalid("Expected a new scenario directory");
      const dir = need(args[0], "directory");
      files = await containedWrites(dir);
      await files.newFolder(dir);
      await files.newFolder(join(dir, "probes"));
      await create(files, join(dir, "intent.md"), intent);
      io.out("Created intent.md and probes/. Use the quality skill to model the scenario.\n");
      return 0;
    }
    if (name !== "check" && name !== "compare") throw new Invalid("Unknown quality command");
    const allowed = ["out", "timeout", ...(name === "check" ? ["config", "policy", "decision", "jar"] : ["base", "head", "base-rev", "head-rev", "gate"])];
    const { values, positionals, tokens } = parseArgs({
      args: [...(split < 0 ? args : args.slice(0, split))], allowPositionals: true, tokens: true,
      options: Object.fromEntries(allowed.map(key => [key, { type: "string" as const }])),
    });
    const names = tokens.flatMap(t => t.kind === "option" ? [t.name] : []);
    if (names.length !== new Set(names).size) throw new Invalid("Duplicate option");
    if (positionals.length !== 1) throw new Invalid("Expected one input");
    const input = resolve(need(positionals[0], "input"));
    const get = (key: string) => values[key] as string | undefined;
    const out = resolve(need(get("out"), "--out"));
    const timeoutMs = Number(get("timeout") ?? "120000");
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2147483647) throw new Invalid("Invalid timeout");
    if (name === "check") {
      if (split >= 0 || !/^[A-Za-z][A-Za-z0-9_]*\.tla$/.test(basename(input))) throw new Invalid("Expected a .tla module");
      const mode = policy(need(get("policy"), "--policy"));
      const decision = mode === "accepted" ? id(need(get("decision"), "--decision")) : undefined;
      if (get("decision") !== undefined && !decision) throw new Invalid("Only accepted risks take --decision");
      const cwd = dirname(input);
      const config = resolve(need(get("config"), "--config"));
      const text = await readFile(config, "utf8");
      const facts = readTlcConfig(text);
      const properties = [...facts.invariants, ...facts.properties];
      if (properties.length !== 1) throw new Invalid("Use exactly one property per configuration");
      const property = properties[0]!;
      const model = await fingerprint(cwd, text);
      const jar = get("jar");
      if (jar !== undefined && createHash("sha256").update(await readFile(jar)).digest("hex") !== tlaToolsPin.sha256) {
        throw new Invalid("TLC jar does not match the pinned digest");
      }
      files = await containedWrites(out);
      await files.newFolder(out);
      const tools = jar === undefined ? await ensureTlaTools(signal) : { jar: resolve(jar) };
      const run = await runTlc(basename(input), { ...tools, cwd, config, signal, timeoutMs, args: ["-workers", "1"] });
      const result: TlcOutcome = run.timedOut ? { kind: "unchecked", reasons: ["timeout"] } :
        parseTlcOutput(run.output, { exitCode: run.exitCode, timedOut: run.timedOut, config: text });
      const changed = model !== await fingerprint(cwd, await readFile(config, "utf8"));
      if (changed || signal.aborted) throw new Error("Model changed or interrupted");
      const report = { version: 1, model, module: basename(input), property, policy: mode, decision,
        tlc: tlaToolsPin.version, timeoutMs, result };
      await save(files, join(out, "check.json"), report);
      io.out(JSON.stringify({ policy: mode, property, result: result.kind, model }) + "\n");
      return checkExit(mode, result);
    }

    if (!command[0]) throw new Invalid("Supply a trusted adapter after --");
    const gate = get("gate") === undefined ? undefined : id(get("gate")!);
    const baseRev = get("base-rev");
    const headRev = get("head-rev");
    const sha = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i;
    if ((baseRev !== undefined || headRev !== undefined) && (!sha.test(baseRev ?? "") || !sha.test(headRev ?? ""))) {
      throw new Invalid("Supply both full revision hashes");
    }
    const base = realPathAsStored(need(get("base"), "--base"));
    const head = realPathAsStored(need(get("head"), "--head"));
    if (base === head) throw new Invalid("Use distinct implementation directories");
    const data = await readFile(join(input, "check.json"), "utf8");
    const report = JSON.parse(data);
    const mode = policy(report?.policy);
    if (report.version !== 1 || report.result?.kind !== "counterexample" ||
        !Array.isArray(report.result.steps) || !report.result.steps.length ||
        !report.result.steps.every(validStep) || typeof report.result.violation !== "string" ||
        typeof report.module !== "string" || !/^[A-Za-z][A-Za-z0-9_]*\.tla$/.test(report.module) ||
        typeof report.property !== "string" || !report.property ||
        !/^[a-f0-9]{64}$/.test(report.model)) throw new Invalid("Expected a quality counterexample with states");
    if (gate && mode !== "fixed") throw new Invalid("A probe or accepted risk cannot gate");
    files = await containedWrites(out);
    await files.newFolder(out);
    const file = join(out, "case.json");
    await create(files, file, data);
    const evidence = files;
    const observe = async (cwd: string) => {
      const result = await replay(cwd, command, file, timeoutMs, signal);
      if (signal.aborted || (await evidence.read(file))?.text !== data) throw new Error("Replay input changed or interrupted");
      return result;
    };
    const before = await observe(base);
    const after = await observe(head);
    const finding = classify(before.observation, after.observation);
    const blocked = !!gate && finding === "regression";
    const summary = {
      version: 1, caseHash: digest(data), model: report.model, policy: mode, property: report.property,
      baseRev, headRev, gate, before, after, finding, blocked,
    };
    await save(files, join(out, "comparison.json"), summary);
    io.out(JSON.stringify(summary) + "\n");
    return finding === "inconclusive" ? 3 : blocked ? 1 : 0;
  } catch (error) {
    if (error instanceof Invalid || error instanceof SyntaxError || error instanceof TypeError) {
      io.err((error instanceof Invalid ? error.message : "Invalid arguments or case JSON") + "\n" + help);
      return 2;
    }
    if (error instanceof Error && "tool" in error && "version" in error) {
      io.err("Pinned tool unavailable. Run pdd-kit tool tla install for installation diagnostics or supply --jar.\n");
      return 3;
    }
    const code = (error as NodeJS.ErrnoException)?.code;
    io.err("Quality run incomplete. Check input files, a fresh output directory and tool installation" +
      (code && /^[A-Z_]+$/.test(code) ? " (" + code + ")" : "") + ".\n");
    return 3;
  } finally {
    files?.close();
  }
}
