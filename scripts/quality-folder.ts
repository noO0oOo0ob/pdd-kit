import { lstat, mkdir } from "node:fs/promises";

// Each caller supplies a trusted parent. Never reuse a linked cache or bundle.
export async function localFolder(path: string) {
  try {
    await mkdir(path, { mode: 0o700 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST" || !(await lstat(path)).isDirectory()) throw error;
  }
}
