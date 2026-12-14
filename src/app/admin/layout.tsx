/* ============================================================================
 * The admin shell.
 *
 * Its own layout, OUTSIDE [locale]: this is a staff tool in one language, and
 * routing it through locale negotiation would only put /en/ in front of every
 * URL for no one's benefit. `src/proxy.ts` excludes /admin for the same reason.
 *
 * The guard runs HERE, so every page beneath it is protected by construction
 * rather than by each page remembering. Pages still call guardAdmin() for the
 * user object — it is cheap, and a page that reads it cannot be moved out from
 * under this layout and quietly lose its protection.
 * ========================================================================== */

import type { Metadata } from 'next'
import { BRAND } from '@/config/brand'
import { guardAdmin } from '@/lib/admin'
import { assertSchemaReady } from '@/db/ready'
import { inboxCounts } from '@/lib/support'
import { SignOutButton } from '@/components/auth/SignOutButton'
import { AdminShell } from '@/components/admin/AdminShell'
import '../globals.css'

export const metadata: Metadata = {
  title: { default: 'Admin', template: '%s · Admin' },
  /* Never in a search index, never followed. */
  robots: { index: false, follow: false, nocache: true },
}

/* Staff pages are always live — and the build never needs the database. */
export const dynamic = 'force-dynamic'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  /* Before anything reads a table: on this machine's database, new code's
     migrations are applied here rather than surfacing as a failed query. */
  await assertSchemaReady()
  const user = await guardAdmin()
  /* The one live number in the nav: conversations waiting for a reply. */
  const support = await inboxCounts().catch(() => ({ open: 0, unread: 0 }))

  return (
    <html lang="en">
      <body className="min-h-screen bg-paper-2">
        <AdminShell
          brand={BRAND.name}
          user={{ name: `${user.firstName} ${user.lastName}`.trim() || user.email, role: user.role.replace('_', ' ') }}
          unread={support.unread}
          signOut={<SignOutButton locale="en" />}
        >
          {children}
        </AdminShell>
      </body>
    </html>
  )
}
