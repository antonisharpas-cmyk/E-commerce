'use client'

/* ============================================================================
 * A product's photos, in order — drag to change which one leads.
 *
 * Each photo is either shared by all colours or linked to one; picking that
 * colour on the product page shows its own photos. A card shows the first
 * colour's photos and steps through them. Order and colour are each saved the
 * moment they change; a failed save puts things back.
 * ========================================================================== */

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { DragHandle, Sortable } from './Sortable'

type Photo = { id: string; url: string; colorHex: string | null }
type Colour = { hex: string; name: string }

export function PhotoOrder({ productId, photos, colours }: { productId: string; photos: Photo[]; colours: Colour[] }) {
  const router = useRouter()
  const [order, setOrder] = useState(photos)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [message, setMessage] = useState('')

  async function save(next: Photo[]) {
    const previous = order
    setOrder(next)
    setStatus('saving')
    try {
      const res = await fetch(`/api/admin/products/${productId}/images`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: next.map((p) => p.id) }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string }
      if (!res.ok || !data.ok) throw new Error(data.message ?? 'Could not save that order.')
      setStatus('saved')
      router.refresh()
    } catch (err) {
      setOrder(previous)
      setStatus('error')
      setMessage(err instanceof Error ? err.message : 'Could not save that order.')
    }
  }

  async function setColour(photo: Photo, hex: string | null) {
    const previous = order
    setOrder(order.map((p) => (p.id === photo.id ? { ...p, colorHex: hex } : p)))
    setStatus('saving')
    try {
      const res = await fetch(`/api/admin/products/${productId}/images`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: photo.id, colour: hex }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string }
      if (!res.ok || !data.ok) throw new Error(data.message ?? 'Could not save that colour.')
      setStatus('saved')
      router.refresh()
    } catch (err) {
      setOrder(previous)
      setStatus('error')
      setMessage(err instanceof Error ? err.message : 'Could not save that colour.')
    }
  }

  const colourOf = (hex: string | null) =>
    hex ? colours.find((c) => c.hex.toLowerCase() === hex.toLowerCase()) ?? null : null

  if (order.length === 0) {
    return <p className="text-sm text-muted">This product has no photos yet.</p>
  }

  return (
    <div>
      <Sortable
        items={order}
        getId={(p) => p.id}
        describe={(p) => `Photo ${order.indexOf(p) + 1}`}
        onChange={save}
        className="grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4"
        renderItem={(photo, { index, dragging, handle }) => (
          <figure className={`rounded-2xl h-full border bg-paper p-2 ${dragging ? 'border-ink' : 'border-line'}`}>
            <div className="relative aspect-4/5 overflow-hidden rounded-xl bg-paper-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt="" draggable={false} className="h-full w-full select-none object-cover" />
              <div className="absolute top-1.5 left-1.5">
                <DragHandle handle={handle} className="bg-paper/90 backdrop-blur-sm" />
              </div>
            </div>
            <figcaption className="mt-2 flex items-center justify-between gap-2 text-xs">
              <span className={index === 0 ? 'font-medium' : 'text-muted'}>
                {index === 0 ? 'Main photo' : `Photo ${index + 1}`}
              </span>
              {colourOf(photo.colorHex) && (
                <span
                  aria-hidden
                  className="h-3.5 w-3.5 shrink-0 rounded-full border border-line"
                  style={{ backgroundColor: colourOf(photo.colorHex)!.hex }}
                />
              )}
            </figcaption>
            {colours.length > 0 && (
              <select
                aria-label={`Colour for photo ${index + 1}`}
                value={colourOf(photo.colorHex)?.hex ?? ''}
                onChange={(e) => setColour(photo, e.target.value || null)}
                onPointerDown={(e) => e.stopPropagation()}
                className="mt-1.5 w-full rounded-xl border border-line bg-paper px-2 py-1.5 text-xs"
              >
                <option value="">All colours</option>
                {colours.map((c) => (
                  <option key={c.hex} value={c.hex}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </figure>
        )}
      />
      <p
        aria-live="polite"
        className={`mt-3 h-5 text-sm ${status === 'error' ? 'text-sale' : 'text-muted'}`}
      >
        {status === 'saving' && 'Saving…'}
        {status === 'saved' && '✓ Saved — the shop shows it now'}
        {status === 'error' && `Not saved: ${message}`}
      </p>
    </div>
  )
}
