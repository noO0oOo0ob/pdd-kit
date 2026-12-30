import { localFolder } from "./quality-folder.ts";
import { printedTail } from "../packages/core/src/workflows/lib/printed-path.ts";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { delimiter, join, resolve } from "node:path";
import { tlaToolsPin } from "../packages/core/src/backends/tla/pins.ts";
import { runProcess } from "../packages/core/src/workflows/lib/processes.ts";

const root = resolve(import.meta.dirname, "..");
const cache = join(root, ".cache", "quality-demo");
await localFolder(join(root, ".cache"));
await localFolder(cache);

async function artifact(name: string, url: string, expected: string) {
  const path = join(cache, name);
  let bytes: Uint8Array;
  try {
    bytes = await readFile(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw new Error(`Cannot fetch ${name} from ${new URL(url).host} (HTTP ${response.status})`);
    bytes = new Uint8Array(await response.arrayBuffer());
    verify();
    await writeFile(path, bytes, { flag: "wx" });
  }
  function verify() {
    if (createHash("sha256").update(bytes).digest("hex") !== expected) throw new Error("Unexpected digest for " + name);
  }
  verify();
  return path;
}

const maven = "https://repo.maven.apache.org/maven2";
const jar = await artifact("tla2tools.jar", tlaToolsPin.url, tlaToolsPin.sha256);
const junit = await artifact("junit.jar", maven + "/junit/junit/4.13.2/junit-4.13.2.jar",
  "8e495b634469d64fb8acfa3495a065cbacc8a0fff55ce1e31007be4c16dc57d3");
const matcher = await artifact("hamcrest.jar", maven + "/org/hamcrest/hamcrest-core/1.3/hamcrest-core-1.3.jar",
  "66fdef91e9739348df7a096aa384a5685f4e875584cce89386a7a47251c4d8e9");
const result = await runProcess([process.execPath, "--import", "./packages/core/test/support/hermetic.ts",
  "--test", "packages/core/test/quality.test.ts", "packages/core/test/quality-real.test.ts"], {
  cwd: root, signal: new AbortController().signal, timeoutMs: 180000,
  env: { ...process.env, PDD_KIT_REAL_QUALITY: "1", TLC_JAR: jar, JUNIT_CP: [junit, matcher].join(delimiter) },
});
process.stdout.write(printedTail(result.stdout));
process.stderr.write(printedTail(result.stderr));
process.exitCode = result.timed_out || result.error || result.left_running ? 1 : result.exit_code ?? 1;
