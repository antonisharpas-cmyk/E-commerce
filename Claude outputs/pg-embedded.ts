import { mkdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'

export async function startEmbedded(dataDir: string, port: number) {
  await mkdir(dataDir, { recursive: true })

  const db = await PGlite.create({ dataDir, extensions: { pg_trgm } })
  const server = new PGLiteSocketServer({
    db,
    port,
    host: '127.0.0.1',
    maxConnections: Number(process.env.EMBEDDED_DB_POOL_MAX ?? 3),
  })

  try {
    await server.start()
  } catch (error) {
    await db.close()
    throw error
  }

  return {
    db,
    async stop() {
      try {
        await server.stop()
      } finally {
        await db.close()
      }
    },
  }
}
