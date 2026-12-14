/* ============================================================================
 * DEMO MODE, part 1 of 2 — runs at the end of `npm run build`.
 *
 * For hosting the shop as a demo on Render's FREE plan: no disk, no external
 * database, 512 MB of memory. Like SowellBites, the data then lives only
 * while the server runs, and every restart (each deploy, each wake-up from
 * sleep) starts again from the same fresh demo catalogue.
 *
 * Creating a PostgreSQL database from nothing needs about 750 MB — more than
 * the free plan has — so it is done HERE, on Render's build machine, once
 * per deploy: a fresh database, the tables, the catalogue, the admin account
 * and the product pictures, packed into .demo-db/atelier.tar.gz. Starting
 * the site then only unpacks that file (scripts/demo-start.ts), which takes
 * about a second and a third of the memory.
 *
 * Also bundles scripts/demo-start.ts into .demo-db/start.mjs, so the server
 * runs as plain `node` — no TypeScript loader, no npm wrapper.
 *
 * Does nothing unless DATABASE_MODE=demo, so local builds and a real
 * database are unaffected.
 * ========================================================================== */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import { build } from 'esbuild'
import { DEMO_DB_CONF } from './demo-conf'

const require = createRequire(import.meta.url)
const TSX = require.resolve('tsx/cli')
const OUT = join(process.cwd(), '.demo-db')
const PORT = Number(process.env.DEMO_BUILD_DB_PORT ?? 5434)
const log = (s: string) => console.log(`[demo-db] ${s}`)

function run(label: string, script: string, env: NodeJS.ProcessEnv): Promise<void> {
  log(label)
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [TSX, script], { stdio: 'inherit', env })
    child.on('error', reject)
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${label} failed (exit ${code})`))))
  })
}

async function main() {
  if ((process.env.DATABASE_MODE ?? '').trim().toLowerCase() !== 'demo') return
  if (!process.env.SEED_ADMIN_PASSWORD) {
    throw new Error('DATABASE_MODE=demo needs SEED_ADMIN_PASSWORD (the admin password) in Render → Environment.')
  }
  if (process.env.SEED_ADMIN_PASSWORD.length < 8) {
    throw new Error(
      `SEED_ADMIN_PASSWORD is ${process.env.SEED_ADMIN_PASSWORD.length} characters; it must be at least 8 (12 or more is better).\n` +
        '  Change it in Render → Environment and deploy again.',
    )
  }

  rmSync(OUT, { recursive: true, force: true })
  mkdirSync(OUT, { recursive: true })
  const dir = mkdtempSync(join(tmpdir(), 'atelier-demo-'))

  log('creating the demo database')
  const engine = await PGlite.create({ dataDir: dir, extensions: { pg_trgm }, postgresqlconf: DEMO_DB_CONF })
  const socket = new PGLiteSocketServer({ db: engine, port: PORT, host: '127.0.0.1' })
  await socket.start()

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: 'production',
    DATABASE_URL: `postgresql://postgres@127.0.0.1:${PORT}/postgres`,
    DATABASE_SSL: 'disable',
    DATABASE_POOL_MAX: '3',
  }
  try {
    await run('tables', 'scripts/db-push.ts', env)
    await run('catalogue and admin account', 'scripts/seed.ts', env)
    await run('product pictures and details', 'scripts/sync-media.ts', env)
  } finally {
    await socket.stop().catch(() => undefined)
  }

  log('packing it')
  const tarball = await engine.dumpDataDir('gzip')
  writeFileSync(join(OUT, 'atelier.tar.gz'), Buffer.from(await tarball.arrayBuffer()))
  await engine.close()
  rmSync(dir, { recursive: true, force: true })

  log('bundling the server')
  await build({
    entryPoints: [join(process.cwd(), 'scripts/demo-start.ts')],
    outfile: join(OUT, 'start.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    packages: 'external',
    logLevel: 'warning',
  })

  if (!existsSync(join(OUT, 'atelier.tar.gz')) || !existsSync(join(OUT, 'start.mjs'))) {
    throw new Error('the demo database was not written')
  }
  log('✓ ready — start the site with:  node .demo-db/start.mjs')
}

main().catch((err: unknown) => {
  console.error(`\n[demo-db] ✗ ${err instanceof Error ? err.message : String(err)}\n`)
  process.exit(1)
})
