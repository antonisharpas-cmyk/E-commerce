/* ============================================================================
 * DEMO MODE, part 2 of 2 — the server on Render's free plan.
 *
 *     node .demo-db/start.mjs        (built from this file by npm run build)
 *
 * One process, like SowellBites' `node dist/index.js`:
 *   1. unpack the demo database the build made (.demo-db/atelier.tar.gz) into
 *      a fresh folder — every start begins from the same catalogue;
 *   2. open it, with small memory settings, on 127.0.0.1;
 *   3. run the website in this same process.
 *
 * About 400 MB in all, inside the free plan's 512 MB. Nothing is kept
 * between restarts: orders, customers and admin changes last until the next
 * deploy, restart or sleep. For a shop that keeps its data, use a disk
 * (EMBEDDED_DB_DIR) or a database (DATABASE_URL) with `npm start` instead.
 * ========================================================================== */

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import { DEMO_DB_CONF } from './demo-conf'

const PORT = Number(process.env.PORT ?? 3000)
const DB_PORT = Number(process.env.EMBEDDED_DB_PORT ?? 5433)
const SNAPSHOT = join(process.cwd(), '.demo-db', 'atelier.tar.gz')
const DIR = process.env.DEMO_DB_DIR?.trim() || '/tmp/atelier-demo-db'
const log = (s: string) => console.log(`[demo] ${s}`)

let engine: PGlite | null = null
let socket: PGLiteSocketServer | null = null
let server: Server | null = null
let stopping = false

async function stop(code = 0) {
  if (stopping) return
  stopping = true
  log('stopping…')
  await new Promise<void>((r) => (server ? server.close(() => r()) : r()))
  if (socket) await socket.stop().catch(() => undefined)
  if (engine) await engine.close().catch(() => undefined)
  process.exit(code)
}
process.on('SIGTERM', () => void stop(0))
process.on('SIGINT', () => void stop(0))

async function main() {
  if (!existsSync(SNAPSHOT)) {
    throw new Error(
      'There is no demo database to start from (.demo-db/atelier.tar.gz).\n' +
        '  In Render → Environment set DATABASE_MODE=demo (and SEED_ADMIN_PASSWORD), then deploy again —\n' +
        '  the build creates it.',
    )
  }

  /* 1. A fresh copy of the demo database, every start. */
  rmSync(DIR, { recursive: true, force: true })
  mkdirSync(DIR, { recursive: true })
  execFileSync('tar', ['-xzf', SNAPSHOT, '-C', DIR], { stdio: ['ignore', 'ignore', 'ignore'] })
  log('demo database unpacked — it resets on every restart')

  /* 2. Open it for the website. */
  engine = await PGlite.create({ dataDir: DIR, extensions: { pg_trgm }, postgresqlconf: DEMO_DB_CONF })
  socket = new PGLiteSocketServer({ db: engine, port: DB_PORT, host: '127.0.0.1', maxConnections: 10 })
  await socket.start()
  /* Set before the website's code loads: it reads them on import. */
  process.env.DATABASE_URL = `postgresql://postgres@127.0.0.1:${DB_PORT}/postgres`
  process.env.DATABASE_SSL = 'disable'
  process.env.DATABASE_POOL_MAX = process.env.DATABASE_POOL_MAX ?? '3'

  /* 3. The website, in this process. */
  const { default: next } = await import('next')
  const app = next({ dev: false, dir: process.cwd() })
  await app.prepare()
  const handle = app.getRequestHandler()
  server = createServer((req, res) => void handle(req, res))
  await new Promise<void>((r) => server!.listen(PORT, '0.0.0.0', () => r()))
  log(`website on port ${PORT}`)
}

main().catch((err: unknown) => {
  console.error(`\n[demo] ✗ ${err instanceof Error ? err.message : String(err)}\n`)
  void stop(1)
})
