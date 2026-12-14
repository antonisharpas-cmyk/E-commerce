/* ============================================================================
 * `npm start` — how the live site starts (Render runs this).
 *
 * The database and everything in it — products, stock, orders, customers,
 * settings, emails — lives on the Render persistent disk:
 *
 *     EMBEDDED_DB_DIR=/var/data/atelier-db
 *
 * (that is also the default on Render when no DATABASE_URL is set). The same
 * embedded PostgreSQL `npm run dev` uses on your computer runs inside this
 * service and keeps its files in that folder, so they survive every deploy
 * and restart.
 *
 * On every start, in this order:
 *   1. the database starts on the disk
 *   2. tables are created or brought up to date (scripts/db-push.ts)
 *   3. an empty database gets the catalogue and the admin account
 *      (scripts/seed.ts — needs SEED_ADMIN_PASSWORD); a database that already
 *      has products only gets what is missing (scripts/add-shoes.ts — nothing
 *      is ever deleted)
 *   4. product pictures in /public are linked (scripts/sync-media.ts)
 *   5. the website starts (`next start` on $PORT)
 *
 * On a deploy or restart (SIGTERM) the website stops first and the database
 * closes last, cleanly, so its files are never left half written.
 *
 * With DATABASE_URL set and no EMBEDDED_DB_DIR, steps 1 is skipped and the
 * rest run against that database (e.g. Render Postgres, later).
 *
 * Limits of a database on a disk, worth knowing: one copy of the site only
 * (Render does not allow scaling a service with a disk), a short pause on
 * each deploy, and backups are Render's daily disk snapshots.
 * ========================================================================== */

import './load-env'

import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import { Client } from 'pg'

const require = createRequire(import.meta.url)
const TSX = require.resolve('tsx/cli')
const NEXT = require.resolve('next/dist/bin/next')

const PORT = process.env.PORT ?? '3000'
const DB_PORT = Number(process.env.EMBEDDED_DB_PORT ?? 5433)
const ON_RENDER = Boolean(process.env.RENDER)
const DIR =
  process.env.EMBEDDED_DB_DIR?.trim() ||
  (ON_RENDER && !process.env.DATABASE_URL ? '/var/data/atelier-db' : '')

const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: process.env.NODE_ENV ?? 'production' }
let engine: PGlite | null = null
let socket: PGLiteSocketServer | null = null
let site: ChildProcess | null = null
let step: ChildProcess | null = null
let stopping = false

const log = (s: string) => console.log(`[start] ${s}`)

/** Run one preparation script to the end; a failure stops the start. */
function run(label: string, script: string): Promise<void> {
  return new Promise((resolve, reject) => {
    log(label)
    step = spawn(process.execPath, [TSX, script], { stdio: 'inherit', env })
    step.on('error', reject)
    step.on('exit', (code) => {
      step = null
      if (code === 0) resolve()
      else reject(new Error(`${label} failed (exit ${code})`))
    })
  })
}

async function productCount(): Promise<number | null> {
  const client = new Client({ connectionString: env.DATABASE_URL, connectionTimeoutMillis: 15_000 })
  await client.connect()
  try {
    const { rows } = await client.query(`select to_regclass('public.products') is not null as t`)
    if (!rows[0]?.t) return null
    const n = await client.query('select count(*)::int as n from products')
    return n.rows[0]?.n ?? 0
  } finally {
    await client.end()
  }
}

async function stop(code = 0) {
  if (stopping) return
  stopping = true
  log('stopping…')
  for (const child of [site, step]) {
    if (child && child.exitCode === null) {
      child.kill('SIGTERM')
      await new Promise((r) => child.once('exit', r))
    }
  }
  /* The database closes last, so nothing is mid-write when it does. */
  if (socket) await socket.stop().catch(() => undefined)
  if (engine) await engine.close().catch((err: unknown) => console.error('[start] database did not close cleanly', err))
  process.exit(code)
}

process.on('SIGTERM', () => void stop(0))
process.on('SIGINT', () => void stop(0))

async function main() {
  /* Demo mode has its own, lighter start (no npm, no TypeScript loader). */
  if ((process.env.DATABASE_MODE ?? '').trim().toLowerCase() === 'demo') {
    throw new Error(
      'DATABASE_MODE=demo starts with  npm start  (scripts/start-entry.mjs) or\n\n' +
        '      node --max-old-space-size=200 --v8-pool-size=1 --liftoff-only .demo-db/start.mjs\n',
    )
  }
  /* A common mix-up: a folder in DATABASE_URL. It must be a database's
     address; a folder belongs in EMBEDDED_DB_DIR. */
  const url = process.env.DATABASE_URL?.trim()
  if (url && !/^postgres(ql)?:\/\//i.test(url)) {
    throw new Error(
      `DATABASE_URL is "${url.length > 40 ? url.slice(0, 40) + '…' : url}", which is not a database address.\n` +
        '  It must look like  postgresql://user:password@host/dbname?sslmode=require\n' +
        '  (copy it from your database provider, e.g. Neon → Connection string).\n' +
        '  A folder such as /var/data is not a database: delete DATABASE_URL, or use EMBEDDED_DB_DIR for a folder on a disk.',
    )
  }
  if (DIR) {
    if (ON_RENDER && DIR.startsWith('/var/data') && !existsSync('/var/data')) {
      throw new Error(
        'There is no disk at /var/data. In Render: this service → Disks → Add disk, mount path /var/data.',
      )
    }
    mkdirSync(DIR, { recursive: true })
    log(`database on the disk: ${DIR}`)
    engine = await PGlite.create({ dataDir: DIR, extensions: { pg_trgm } })
    socket = new PGLiteSocketServer({
      db: engine,
      port: DB_PORT,
      host: '127.0.0.1',
      maxConnections: Number(process.env.EMBEDDED_DB_MAX_CONNECTIONS ?? 10),
    })
    await socket.start()
    env.DATABASE_URL = `postgresql://postgres@127.0.0.1:${DB_PORT}/postgres`
    env.DATABASE_SSL = 'disable'
    /* One engine underneath: a few connections are plenty, queries queue. */
    env.DATABASE_POOL_MAX = env.DATABASE_POOL_MAX ?? '3'
    log(`ready on 127.0.0.1:${DB_PORT}`)
  } else if (!env.DATABASE_URL) {
    throw new Error('Neither EMBEDDED_DB_DIR nor DATABASE_URL is set — nowhere to keep the shop\'s data.')
  }

  await run('tables: create / update', 'scripts/db-push.ts')

  const count = await productCount()
  if (!count) {
    if (process.env.NODE_ENV === 'production' && !process.env.SEED_ADMIN_PASSWORD) {
      throw new Error('First start on an empty database: set SEED_ADMIN_PASSWORD (the admin\'s first password) in Render → Environment.')
    }
    await run('empty database: loading the catalogue and the admin account', 'scripts/seed.ts')
  } else {
    await run(`${count} products found: adding only what is missing`, 'scripts/add-shoes.ts')
  }
  await run('linking product pictures', 'scripts/sync-media.ts')

  log(`website on port ${PORT}`)
  site = spawn(process.execPath, [NEXT, 'start', '-p', PORT], { stdio: 'inherit', env })
  site.on('exit', (code) => {
    if (!stopping) void stop(code ?? 1)
  })
}

main().catch((err: unknown) => {
  console.error(`\n[start] ✗ ${err instanceof Error ? err.message : String(err)}\n`)
  void stop(1)
})
