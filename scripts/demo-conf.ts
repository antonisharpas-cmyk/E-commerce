/* PostgreSQL memory settings for the demo database on a 512 MB server.
 *
 * The default shared_buffers (128 MB) is sized for a database server, not
 * for a shop of a hundred products sharing its memory with the website.
 * 16 MB holds the whole catalogue comfortably and keeps the database at
 * about 200 MB instead of 330 MB. */
export const DEMO_DB_CONF = [
  'shared_buffers=16MB',
  'work_mem=2MB',
  'maintenance_work_mem=8MB',
  'temp_buffers=2MB',
  'wal_buffers=512kB',
]
