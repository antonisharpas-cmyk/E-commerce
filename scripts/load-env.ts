/* Imported FIRST by every script. ESM evaluates imports in declaration order,
   so this guarantees process.env is populated before src/db is constructed —
   a dotenv call in the script body runs too late, because the db import is
   hoisted above it.

   The order below is Next.js's own precedence, so a script and the dev server
   never disagree about which database they are talking to: the first file that
   defines a variable wins. `.env.local` is yours and gitignored; the committed
   `.env.development` only supplies the local-development defaults that make a
   fresh clone run without hand-writing a dotfile. */
import { config } from 'dotenv'
/* On the live server (Render sets RENDER; `npm start` sets production) the
   laptop defaults in .env.development must not apply — above all its
   DATABASE_URL pointing at this machine. Render's Environment settings are
   already in process.env, and dotenv never overrides those. */
const live = process.env.NODE_ENV === 'production' || Boolean(process.env.RENDER)
config({ path: live ? ['.env.local', '.env'] : ['.env.local', '.env.development', '.env'], quiet: true })
