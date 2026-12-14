/* npm run db:products (also: npm run db:shoes) — add the Shoes categories
   and the fuller catalogue (five products per category) to the database you
   already have. Nothing is deleted or changed; run it as often as you like.
   A fresh `npm run db:seed` includes all of it anyway. */

import './load-env'
import { pool } from '../src/db'
import { insertMore, insertShoes } from './shoes-db'

async function main() {
  const shoes = await insertShoes()
  const more = await insertMore()
  console.log(`✓ ${shoes.categories} new categories, ${shoes.products + more.products} new products, ${shoes.variants + more.variants} new sizes`)
  if (!shoes.products && !more.products) console.log('  (everything was already there — nothing changed)')
  else console.log('  Product pictures: run `npm run art` if any new product shows no image.')
}

main()
  .catch((err) => {
    /* The driver's real reason is on `cause`; Drizzle's message only shows
       the query. Say plainly when the database simply is not running. */
    const cause = (err as { cause?: { code?: string; message?: string } })?.cause
    const refused = cause?.code === 'ECONNREFUSED' || /ECONNREFUSED/.test(String(cause?.message ?? err))
    if (refused) {
      console.error('✗ The database is not running.')
      console.error('  Start the shop first in another terminal:  npm run dev')
      console.error('  (it starts the database), then run:          npm run db:products')
    } else {
      console.error('✗', err instanceof Error ? err.message : err)
      if (cause?.message) console.error('  cause:', cause.message)
    }
    process.exitCode = 1
  })
  .finally(() => pool.end())
