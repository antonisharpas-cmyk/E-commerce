/* ============================================================================
 * `npm start` — picks how the shop starts.
 *
 *   DATABASE_MODE=demo   the free-plan demo (scripts/demo-start.ts, built to
 *                        .demo-db/start.mjs), run right here in this process:
 *                        plain node, no TypeScript loader, small memory.
 *   otherwise            the normal start with a disk or a database
 *                        (scripts/start.ts).
 *
 * Plain JavaScript on purpose, so it needs nothing compiled to run. Render's
 * default Start Command (`npm run start`) therefore works in both modes.
 *
 * The node flags in package.json keep the demo inside 512 MB on any server:
 *   --max-old-space-size=200  the website's JavaScript memory, capped
 *   --v8-pool-size=1          ONE helper thread. By default Node starts one
 *                             per CPU of the machine, and each compiles the
 *                             database engine (WebAssembly) at the same time —
 *                             on a big shared host that alone can pass 512 MB.
 *   --liftoff-only            compile the database engine once, quickly and
 *                             small, instead of a second optimised copy.
 * Measured: about 340 MB after start, under 400 MB with 20 visitors at once.
 * ========================================================================== */

import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const demo = (process.env.DATABASE_MODE ?? '').trim().toLowerCase() === 'demo'

if (demo) {
  const entry = join(root, '.demo-db', 'start.mjs')
  if (!existsSync(entry)) {
    console.error(
      '\n[start] ✗ DATABASE_MODE=demo, but the build did not make the demo (.demo-db/start.mjs).\n' +
        '  Check the build log for "[demo-db]" lines; the Build Command must be  npm ci && npm run build\n',
    )
    process.exit(1)
  }
  await import(pathToFileURL(entry).href)
} else {
  const child = spawn(process.execPath, ['--import', 'tsx', join(root, 'scripts', 'start.ts')], {
    stdio: 'inherit',
    env: process.env,
  })
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => child.kill(signal))
  child.on('exit', (code) => process.exit(code ?? 1))
}
