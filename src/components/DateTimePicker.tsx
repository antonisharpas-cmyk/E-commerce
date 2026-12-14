'use client'

/* A date (and time) picker in the shop's own look — black on white, square
 * corners, the same type as every other field — instead of the browser's
 * built-in calendar, which looks different in every browser and ignores the
 * brand.
 *
 *   · day grid Monday → Sunday, today outlined, the chosen day filled black
 *   · month and year chosen from their own lists, or ‹ › a month at a time
 *   · hour and minute (5-minute steps) when `withTime`
 *   · days before `min` cannot be picked
 *   · keyboard: arrows move a day / week, Enter picks, Escape closes
 *
 * Value in and out: "YYYY-MM-DDTHH:mm" (or "YYYY-MM-DD" without time) in
 * local time — the same string a native datetime-local input uses. */

import { useEffect, useId, useRef, useState } from 'react'

type Props = {
  value: string
  onChange: (value: string) => void
  min?: string
  withTime?: boolean
  label: string
  locale?: string
  placeholder?: string
  className?: string
}

const pad = (n: number) => String(n).padStart(2, '0')
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function parse(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value)
  if (!m) return null
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0))
}

export function DateTimePicker({ value, onChange, min, withTime = false, label, locale = 'en-GB', placeholder, className = '' }: Props) {
  const id = useId()
  const wrap = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const selected = parse(value)
  const minDate = min ? parse(min) : null
  const [open, setOpen] = useState(false)
  /* The month on show, and the day the keyboard is on. */
  const [cursor, setCursor] = useState<Date>(() => selected ?? minDate ?? new Date())

  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', away)
    return () => document.removeEventListener('mousedown', away)
  }, [open])

  useEffect(() => {
    if (open) grid.current?.querySelector<HTMLButtonElement>('[data-cursor="true"]')?.focus()
  }, [open, cursor])

  const hours = selected?.getHours() ?? (minDate ? minDate.getHours() : 9)
  const minutes = selected ? selected.getMinutes() - (selected.getMinutes() % 5) : 0

  function emit(day: Date, h = hours, m = minutes) {
    let next = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m)
    if (minDate && next < minDate) next = new Date(minDate)
    onChange(withTime ? `${dayKey(next)}T${pad(next.getHours())}:${pad(next.getMinutes())}` : dayKey(next))
  }

  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const first = new Date(year, month, 1)
  const lead = (first.getDay() + 6) % 7 /* Monday first */
  const daysIn = new Date(year, month + 1, 0).getDate()
  const cells: (Date | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysIn }, (_, i) => new Date(year, month, i + 1)),
  ]
  while (cells.length % 7) cells.push(null)

  const today = dayKey(new Date())
  const minKey = minDate ? dayKey(minDate) : null
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: 'short' }).slice(0, 2),
  )
  const monthNames = Array.from({ length: 12 }, (_, i) => new Date(2024, i, 1).toLocaleDateString(locale, { month: 'long' }))
  const baseYear = new Date().getFullYear()
  const years = Array.from({ length: 6 }, (_, i) => (minDate ? minDate.getFullYear() : baseYear - 1) + i)

  const shown = selected
    ? selected.toLocaleString(locale, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
      })
    : (placeholder ?? (withTime ? 'Choose a date and time' : 'Choose a date'))

  function move(days: number) {
    setCursor((c) => new Date(c.getFullYear(), c.getMonth(), c.getDate() + days))
  }

  return (
    <div ref={wrap} className={`relative inline-block ${className}`}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${label}: ${shown}`}
        onClick={() => {
          setCursor(selected ?? minDate ?? new Date())
          setOpen((o) => !o)
        }}
        className={`flex min-h-[2.75rem] w-full items-center justify-between gap-3 border bg-paper px-3.5 py-2.5 text-left text-sm outline-none transition-colors focus:border-ink ${
          open ? 'border-ink' : 'border-line hover:border-ink'
        } ${selected ? 'text-ink' : 'text-muted'}`}
      >
        <span className="truncate">{shown}</span>
        <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="3.5" y="5" width="17" height="15.5" />
          <path d="M3.5 9.5h17M8 3v4M16 3v4" />
        </svg>
      </button>

      {open && (
        <div
          id={id}
          role="dialog"
          aria-label={label}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              setOpen(false)
            }
          }}
          className="absolute left-0 z-50 mt-1 w-[19rem] max-w-[calc(100vw-2rem)] border border-ink bg-paper p-3 text-sm shadow-[0_8px_24px_rgba(0,0,0,0.08)]"
        >
          <div className="mb-2 flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCursor(new Date(year, month - 1, 1))}
              aria-label="Previous month"
              className="grid h-9 w-9 place-items-center hover:bg-paper-2"
            >
              ‹
            </button>
            <select
              aria-label="Month"
              value={month}
              onChange={(e) => setCursor(new Date(year, Number(e.target.value), 1))}
              className="min-w-0 flex-1 border border-line bg-paper px-2 py-1.5 text-sm capitalize outline-none focus:border-ink"
            >
              {monthNames.map((m, i) => (
                <option key={m} value={i}>
                  {m}
                </option>
              ))}
            </select>
            <select
              aria-label="Year"
              value={year}
              onChange={(e) => setCursor(new Date(Number(e.target.value), month, 1))}
              className="border border-line bg-paper px-2 py-1.5 text-sm tabular-nums outline-none focus:border-ink"
            >
              {(years.includes(year) ? years : [...years, year].sort()).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setCursor(new Date(year, month + 1, 1))}
              aria-label="Next month"
              className="grid h-9 w-9 place-items-center hover:bg-paper-2"
            >
              ›
            </button>
          </div>

          <div className="grid grid-cols-7 text-center label text-muted">
            {weekdays.map((w) => (
              <span key={w} className="py-1.5">
                {w}
              </span>
            ))}
          </div>
          <div
            ref={grid}
            role="grid"
            className="grid grid-cols-7 gap-px"
            onKeyDown={(e) => {
              const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
              if (steps[e.key]) {
                e.preventDefault()
                move(steps[e.key])
              }
            }}
          >
            {cells.map((d, i) => {
              if (!d) return <span key={`x${i}`} />
              const key = dayKey(d)
              const disabled = minKey !== null && key < minKey
              const isSel = selected !== null && key === dayKey(selected)
              const isCursor = key === dayKey(cursor)
              return (
                <button
                  key={key}
                  type="button"
                  disabled={disabled}
                  data-cursor={isCursor}
                  tabIndex={isCursor ? 0 : -1}
                  aria-pressed={isSel}
                  aria-label={d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                  onClick={() => {
                    setCursor(d)
                    emit(d)
                    if (!withTime) setOpen(false)
                  }}
                  className={`h-9 tabular-nums outline-none transition-colors ${
                    isSel
                      ? 'bg-ink text-paper'
                      : disabled
                        ? 'cursor-not-allowed text-line-strong'
                        : 'hover:bg-paper-2 focus-visible:bg-paper-2'
                  } ${key === today && !isSel ? 'ring-1 ring-inset ring-ink' : ''}`}
                >
                  {d.getDate()}
                </button>
              )
            })}
          </div>

          {withTime && (
            <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
              <span className="label text-muted">Time</span>
              <select
                aria-label="Hour"
                value={hours}
                onChange={(e) => emit(selected ?? cursor, Number(e.target.value), minutes)}
                className="border border-line bg-paper px-2 py-1.5 tabular-nums outline-none focus:border-ink"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {pad(h)}
                  </option>
                ))}
              </select>
              <span aria-hidden>:</span>
              <select
                aria-label="Minute"
                value={minutes}
                onChange={(e) => emit(selected ?? cursor, hours, Number(e.target.value))}
                className="border border-line bg-paper px-2 py-1.5 tabular-nums outline-none focus:border-ink"
              >
                {Array.from({ length: 12 }, (_, i) => i * 5).map((m) => (
                  <option key={m} value={m}>
                    {pad(m)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl ml-auto bg-ink px-3.5 py-2 label text-paper hover:opacity-85"
              >
                Done
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
