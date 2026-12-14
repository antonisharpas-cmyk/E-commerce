'use client'

/* What staff can do for one customer. Each change updates the page at once
   (router.refresh) and is written to the audit log by the server. */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ConfirmDialog } from './ConfirmDialog'
import { btn, input } from './ui'

type Action = 'change_email' | 'send_reset' | 'sign_out' | 'disable' | 'enable'

export function CustomerActions({ id, email, isActive }: { id: string; email: string; isActive: boolean }) {
  const router = useRouter()
  const [busy, setBusy] = useState<Action | null>(null)
  const [note, setNote] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null)
  const [editing, setEditing] = useState(false)
  const [newEmail, setNewEmail] = useState(email)
  const [confirm, setConfirm] = useState<Action | null>(null)

  async function run(action: Action, extra: Record<string, unknown> = {}) {
    setBusy(action)
    setNote(null)
    try {
      const res = await fetch(`/api/admin/customers/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string }
      setNote({ tone: res.ok && data.ok ? 'ok' : 'bad', text: data.message ?? (res.ok ? 'Done.' : 'Something went wrong.') })
      if (res.ok && data.ok) {
        if (action === 'change_email') setEditing(false)
        router.refresh()
      }
    } catch {
      setNote({ tone: 'bad', text: 'Could not reach the server.' })
    } finally {
      setBusy(null)
      setConfirm(null)
    }
  }

  return (
    <div className="space-y-4 text-sm">
      {note && (
        <p role={note.tone === 'bad' ? 'alert' : 'status'} className={note.tone === 'bad' ? 'text-sale' : 'text-ok'}>
          {note.text}
        </p>
      )}

      {editing ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault()
            setConfirm('change_email')
          }}
        >
          <label className="label block text-muted" htmlFor="cust-email">
            New email
          </label>
          <input id="cust-email" type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className={input} />
          <p className="text-xs text-muted">They will be signed out, and asked for a code sent to the new address at their next sign-in.</p>
          <div className="flex gap-2">
            <button type="submit" disabled={busy !== null} className={btn.primary}>
              Change email
            </button>
            <button type="button" onClick={() => setEditing(false)} className={btn.secondary}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setEditing(true)} className={`${btn.secondary} w-full`}>
          Change email
        </button>
      )}

      <button type="button" disabled={busy !== null} onClick={() => run('send_reset')} className={`${btn.secondary} w-full`}>
        {busy === 'send_reset' ? 'Sending…' : 'Send a password-reset code'}
      </button>
      <button type="button" disabled={busy !== null} onClick={() => setConfirm('sign_out')} className={`${btn.secondary} w-full`}>
        Sign out on every device
      </button>
      {isActive ? (
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => setConfirm('disable')}
          className="w-full border border-sale/40 px-4 py-2.5 label text-sale hover:bg-sale/5 disabled:opacity-40"
        >
          Disable account
        </button>
      ) : (
        <button type="button" disabled={busy !== null} onClick={() => run('enable')} className={`${btn.primary} w-full`}>
          {busy === 'enable' ? '…' : 'Enable account'}
        </button>
      )}
      <p className="text-xs text-muted">Passwords are never shown to staff. A customer who forgot theirs gets a reset code by email.</p>

      <ConfirmDialog
        open={confirm !== null}
        title={
          confirm === 'change_email'
            ? `Change the email to ${newEmail.trim()}?`
            : confirm === 'disable'
              ? 'Disable this account?'
              : 'Sign out on every device?'
        }
        body={
          confirm === 'change_email'
            ? 'They are signed out now. At their next sign-in a 6-digit code goes to the new address, and they get in only after entering it.'
            : confirm === 'disable'
              ? 'They are signed out everywhere and cannot sign in until you enable the account again. Their orders stay as they are.'
              : 'Every session ends; they sign in again with their password.'
        }
        confirmLabel={confirm === 'change_email' ? 'Change email' : confirm === 'disable' ? 'Disable' : 'Sign out'}
        tone={confirm === 'disable' ? 'danger' : 'primary'}
        busy={busy !== null}
        onConfirm={() => (confirm === 'change_email' ? run('change_email', { email: newEmail.trim() }) : confirm && run(confirm))}
        onCancel={() => setConfirm(null)}
      />
    </div>
  )
}
