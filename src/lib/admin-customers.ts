/* ============================================================================
 * Admin → Customers: everyone with an account (staff accounts are not
 * listed here), what they bought, and the few things staff may do for them.
 *
 * Staff can: change a customer's email (they confirm it with a code at their
 * next sign-in), send a password-reset code, sign them out everywhere, and
 * disable / re-enable the account. Staff can NEVER see or set a password.
 * ========================================================================== */

import { and, desc, eq, sql } from 'drizzle-orm'
import { db } from '@/db'
import { addresses, marketingConsents, newsletterSubscribers, orders, sessions, users } from '@/db/schema'
import { ADMIN_PAGE_SIZE, type Sort } from '@/lib/list-sort'
import { orderBy } from '@/lib/list-sort-sql'

export const CUSTOMER_SORTS = ['name', 'email', 'phone', 'orders', 'spent', 'joined', 'last_login', 'status'] as const
export type CustomerSort = Sort<(typeof CUSTOMER_SORTS)[number]>
export type CustomerView = 'all' | 'active' | 'disabled' | 'unverified' | 'buyers'

/* Paid orders only: an abandoned Stripe page is not a purchase. */
const PAID = sql`o.status not in ('PENDING', 'PAYMENT_PENDING', 'CANCELLED', 'REFUNDED')`

export async function listCustomers(opts: { q?: string; view?: CustomerView; page?: number; sort?: CustomerSort }) {
  const page = Math.max(1, Math.floor(opts.page ?? 1))
  const q = opts.q?.trim().toLowerCase().slice(0, 120)
  const pat = q ? `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null
  const view =
    opts.view === 'active'
      ? sql`u.is_active and not u.email_unverified`
      : opts.view === 'disabled'
        ? sql`not u.is_active`
        : opts.view === 'unverified'
          ? sql`(u.email_unverified or u.email_verified_at is null)`
          : opts.view === 'buyers'
            ? sql`s.orders > 0`
            : sql`true`

  const res = await db.execute<{
    id: string
    first_name: string
    last_name: string
    email: string
    phone: string
    is_active: boolean
    email_unverified: boolean
    email_verified_at: Date | null
    created_at: Date
    last_login_at: Date | null
    orders: number
    spent: number
    total: number
  }>(sql`
    select u.id, u.first_name, u.last_name, u.email, u.phone, u.is_active, u.email_unverified,
           u.email_verified_at, u.created_at, u.last_login_at,
           s.orders, s.spent, count(*) over ()::int as total
    from users u
    join lateral (
      select count(*)::int as orders, coalesce(sum(o.total_cents), 0)::int as spent
      from orders o where o.user_id = u.id and ${PAID}
    ) s on true
    where u.role = 'CUSTOMER'
      and ${view}
      ${pat ? sql`and (lower(u.email) like ${pat} or lower(u.first_name || ' ' || u.last_name) like ${pat} or u.phone like ${pat})` : sql``}
    order by ${orderBy(
      {
        name: sql`lower(u.first_name || ' ' || u.last_name)`,
        email: sql`lower(u.email)`,
        phone: sql`u.phone`,
        orders: sql`s.orders`,
        spent: sql`s.spent`,
        joined: sql`u.created_at`,
        last_login: sql`u.last_login_at`,
        status: sql`case when not u.is_active then 2 when u.email_unverified then 1 else 0 end`,
      },
      opts.sort ?? { key: 'joined', dir: 'desc' },
      sql`u.created_at desc, u.id`,
    )}
    limit ${ADMIN_PAGE_SIZE} offset ${(page - 1) * ADMIN_PAGE_SIZE}`)

  const total = Number(res.rows[0]?.total ?? 0)
  return {
    rows: res.rows.map((r) => ({
      id: r.id,
      name: `${r.first_name} ${r.last_name}`.trim(),
      email: r.email,
      phone: r.phone,
      isActive: r.is_active,
      emailUnverified: r.email_unverified || !r.email_verified_at,
      joined: new Date(r.created_at),
      lastLogin: r.last_login_at ? new Date(r.last_login_at) : null,
      orders: Number(r.orders),
      spentCents: Number(r.spent),
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
  }
}

export async function customerCounts() {
  const res = await db.execute<Record<string, number>>(sql`
    select count(*)::int as all,
           count(*) filter (where is_active and not email_unverified)::int as active,
           count(*) filter (where not is_active)::int as disabled,
           count(*) filter (where email_unverified or email_verified_at is null)::int as unverified,
           count(*) filter (where exists (select 1 from orders o where o.user_id = users.id and ${PAID}))::int as buyers
    from users where role = 'CUSTOMER'`)
  const r = res.rows[0] ?? {}
  return {
    all: Number(r.all ?? 0),
    active: Number(r.active ?? 0),
    disabled: Number(r.disabled ?? 0),
    unverified: Number(r.unverified ?? 0),
    buyers: Number(r.buyers ?? 0),
  }
}

/** One customer: details (never the password), orders, addresses, consent. */
export async function getCustomer(id: string, opts: { ordersPage?: number } = {}) {
  const [u] = await db
    .select({
      id: users.id,
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
      pendingEmail: users.pendingEmail,
      emailUnverified: users.emailUnverified,
      emailVerifiedAt: users.emailVerifiedAt,
      phone: users.phone,
      role: users.role,
      isActive: users.isActive,
      locale: users.locale,
      createdAt: users.createdAt,
      lastLoginAt: users.lastLoginAt,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1)
  if (!u || u.role !== 'CUSTOMER') return null

  const page = Math.max(1, Math.floor(opts.ordersPage ?? 1))
  const [orderRows, addressRows, consentRows, subscriber, sessionCount, totals] = await Promise.all([
    db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        totalCents: orders.totalCents,
        deliveryKind: orders.deliveryKind,
        createdAt: orders.createdAt,
        total: sql<number>`count(*) over ()`.mapWith(Number),
      })
      .from(orders)
      .where(and(eq(orders.userId, id), sql`${orders.status} not in ('PENDING', 'PAYMENT_PENDING')`))
      .orderBy(desc(orders.createdAt))
      .limit(ADMIN_PAGE_SIZE)
      .offset((page - 1) * ADMIN_PAGE_SIZE),
    db.select().from(addresses).where(eq(addresses.userId, id)).orderBy(desc(addresses.isDefault), desc(addresses.createdAt)),
    db
      .select({ granted: marketingConsents.granted, source: marketingConsents.source, createdAt: marketingConsents.createdAt })
      .from(marketingConsents)
      .where(sql`${marketingConsents.userId} = ${id} or lower(${marketingConsents.email}) = ${u.email.toLowerCase()}`)
      .orderBy(desc(marketingConsents.createdAt))
      .limit(10),
    db
      .select({ status: newsletterSubscribers.status })
      .from(newsletterSubscribers)
      .where(sql`lower(${newsletterSubscribers.email}) = ${u.email.toLowerCase()}`)
      .limit(1),
    db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(sessions)
      .where(and(eq(sessions.userId, id), sql`${sessions.revokedAt} is null`, sql`${sessions.expiresAt} > now()`)),
    db.execute<{ orders: number; spent: number }>(sql`
      select count(*)::int as orders, coalesce(sum(o.total_cents), 0)::int as spent
      from orders o where o.user_id = ${id} and ${PAID}`),
  ])

  const ordersTotal = orderRows[0]?.total ?? 0
  return {
    ...u,
    orders: orderRows,
    ordersPage: page,
    ordersPages: Math.max(1, Math.ceil(ordersTotal / ADMIN_PAGE_SIZE)),
    ordersTotal,
    paidOrders: Number(totals.rows[0]?.orders ?? 0),
    spentCents: Number(totals.rows[0]?.spent ?? 0),
    addresses: addressRows,
    consents: consentRows,
    newsletter: subscriber[0]?.status ?? null,
    activeSessions: sessionCount[0]?.n ?? 0,
  }
}

export type AdminCustomer = NonNullable<Awaited<ReturnType<typeof getCustomer>>>

/** Disable (signed out everywhere, cannot sign in) or re-enable. */
export async function setCustomerActive(id: string, active: boolean) {
  const [row] = await db
    .update(users)
    .set({ isActive: active, updatedAt: new Date() })
    .where(and(eq(users.id, id), eq(users.role, 'CUSTOMER')))
    .returning({ id: users.id })
  if (!row) return false
  if (!active) {
    const { revokeAllSessionsForUser } = await import('@/lib/auth/session')
    await revokeAllSessionsForUser(id)
  }
  return true
}
