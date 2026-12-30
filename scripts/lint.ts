#!/usr/bin/env bun

/** Runs biome and every typecheck, reporting all failures at once. */
const commands = [
  "bunx --bun biome check",
  "bun run result:typecheck",
  "bun run server:typecheck",
  "bun run backend:typecheck",
  "bun run frontend:typecheck",
]

let failed = false
for (const command of commands) {
  console.log(`\n🔍 ${command}`)
  const proc = Bun.spawn(command.split(" "), {
    stdout: "inherit",
    stderr: "inherit",
  })
  if ((await proc.exited) !== 0) failed = true
}

console.log(failed ? "\n❌ Some checks failed" : "\n✅ All checks passed")
process.exit(failed ? 1 : 0)

export {}
