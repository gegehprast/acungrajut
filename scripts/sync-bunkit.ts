#!/usr/bin/env bun

/**
 * Copy @bunkit/server and @bunkit/result from a bunkit checkout.
 *
 *   BUNKIT_DIR=~/dev/bunkit bun run bunkit:sync
 *
 * The packages are not published to npm, so they are vendored in ./packages.
 * Change them in the bunkit repository first, then sync.
 */
import { cp, rm } from "node:fs/promises"
import path from "node:path"

const source = process.env.BUNKIT_DIR
if (
  !source ||
  !(await Bun.file(`${source}/packages/server/package.json`).exists())
) {
  console.error("Set BUNKIT_DIR to a bunkit checkout.")
  process.exit(1)
}

const root = path.join(import.meta.dir, "..")
for (const name of ["server", "result"]) {
  for (const entry of [
    "src",
    "tests",
    "package.json",
    "README.md",
    "tsconfig.json",
  ]) {
    const target = path.join(root, "packages", name, entry)
    await rm(target, { recursive: true, force: true })
    await cp(path.join(source, "packages", name, entry), target, {
      recursive: true,
    })
  }
  console.log(`✅ packages/${name}`)
}
