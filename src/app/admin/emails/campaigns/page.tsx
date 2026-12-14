/* ============================================================================
 * Marketing & Emails → Campaigns: new-arrival and promotion mailings to
 * newsletter subscribers. Nothing is mailed automatically when a product is
 * added — every mailing is written and sent (or scheduled) here.
 * ========================================================================== */

import { guardAdmin } from '@/lib/admin'
import { audienceSizes, campaignPickerProducts, CAMPAIGN_SORTS, listCampaigns } from '@/lib/newsletter'
import { pageOf, parseSort } from '@/lib/list-sort'
import { SortHeader } from '@/components/SortHeader'
import { db } from '@/db'
import { newsletterCampaigns } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { getCategoryTree, t as tField } from '@/lib/catalog'
import { getSettings } from '@/lib/settings'
import { CampaignComposer } from '@/components/admin/CampaignComposer'
import { CampaignCancel } from '@/components/admin/CampaignCancel'
import { Pagination, Pill, withParams } from '@/components/admin/ui'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Campaigns' }

const when = (d: Date | null) =>
  d ? d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Nicosia' }) : 'Not yet'

type SP = Record<string, string | string[] | undefined>

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<SP> }) {
  await guardAdmin('/admin/emails/campaigns')
  const sp = await searchParams
  const sort = parseSort(sp.sort, CAMPAIGN_SORTS, { key: 'created', dir: 'desc' })
  const sortHref = (v: string) => withParams('/admin/emails/campaigns', sp, { sort: v, page: null })
  const [sizes, list, products, tree, settings, sendingNow] = await Promise.all([
    audienceSizes(),
    listCampaigns({ page: pageOf(sp.page), sort }),
    campaignPickerProducts(),
    getCategoryTree(),
    getSettings(['email_test_address', 'marketing_cooldown_hours']),
    db.select({ id: newsletterCampaigns.id }).from(newsletterCampaigns).where(eq(newsletterCampaigns.status, 'SENDING')).limit(1),
  ])
  const campaigns = list.rows
  const categories = tree.flatMap((root) => [
    { id: root.id, label: tField(root.name, 'en') },
    ...root.children.map((c) => ({ id: c.id, label: `${tField(root.name, 'en')} › ${tField(c.name, 'en')}` })),
  ])
  const sending = sendingNow.length > 0

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <section className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
        <h2 className="text-lg font-semibold tracking-tight">New mailing</h2>
        <p className="mb-5 mt-1 text-sm text-muted">
          To confirmed subscribers only. Anyone who had a marketing email in the last {settings.marketing_cooldown_hours} hours is
          skipped for this one (Settings).
        </p>
        <CampaignComposer
          audience={sizes}
          sending={sending}
          products={products}
          categories={categories}
          testAddress={settings.email_test_address}
        />
      </section>

      <section className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
        <h2 className="text-lg font-semibold tracking-tight">Mailings</h2>
        {list.total > 0 && (
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 label text-muted">
            <span>Sort</span>
            <SortHeader label="Date" k="created" sort={sort} first="desc" href={sortHref} />
            <SortHeader label="Subject" k="subject" sort={sort} href={sortHref} />
            <SortHeader label="Type" k="kind" sort={sort} href={sortHref} />
            <SortHeader label="Status" k="status" sort={sort} href={sortHref} />
            <SortHeader label="Recipients" k="audience" sort={sort} first="desc" href={sortHref} />
          </p>
        )}
        {campaigns.length === 0 ? (
          <p className="mt-4 text-sm text-muted">Nothing sent yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--color-line)] text-sm">
            {campaigns.map((c) => {
              const content = (c.content ?? {}) as { audience?: string; promoCode?: string }
              return (
                <li key={c.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{c.subject}</span>
                    <span className="text-xs text-muted">
                      {c.kind === 'promotion' ? 'Promotion' : 'New arrivals'}
                      {content.audience && content.audience !== 'all' && ` · ${content.audience.toUpperCase()} only`}
                      {content.promoCode && ` · code ${content.promoCode}`} ·{' '}
                      {c.status === 'SCHEDULED' ? `for ${when(c.scheduledAt)}` : when(c.startedAt ?? c.createdAt)}
                    </span>
                  </span>
                  <span className="text-right text-xs tabular-nums">
                    {c.status === 'SCHEDULED' ? (
                      <span className="flex items-center gap-3">
                        <Pill tone="warn">Scheduled · {c.recipientCount}</Pill>
                        <CampaignCancel id={c.id} />
                      </span>
                    ) : c.status === 'SENDING' ? (
                      <Pill tone="warn">
                        Sending {c.sentCount + c.failedCount + c.skippedCount}/{c.recipientCount}
                      </Pill>
                    ) : c.status === 'CANCELLED' ? (
                      <Pill tone="off">Cancelled</Pill>
                    ) : (
                      <>
                        {c.sentCount} sent
                        {c.skippedCount > 0 && <span className="ml-2 text-muted">{c.skippedCount} skipped (frequency)</span>}
                        {c.failedCount > 0 && <span className="ml-2 text-sale">{c.failedCount} failed</span>}
                      </>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
        <Pagination
          page={list.page}
          pages={list.pages}
          total={list.total}
          noun={['mailing', 'mailings']}
          href={(p) => withParams('/admin/emails/campaigns', sp, { page: p })}
        />
      </section>
    </div>
  )
}
